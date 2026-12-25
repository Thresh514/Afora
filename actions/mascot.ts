"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getNeonDb } from "@/lib/neon/db";
import { mascotRewards, users } from "@/database/postgres/drizzle-schema";
import { requireUser } from "@/lib/server/authorization";
import {
  accessories,
  defaultMascot,
  expressions,
  type Accessory,
  type MascotConfig,
  type MascotState,
} from "@/lib/mascot";

const accessory = z.enum(["glasses", "beanie", "star", "headphones", "crown"]);
const settings = z.object({
  expression: z.enum(expressions),
  equipped: z.array(accessory).max(2),
  visible: z.boolean(),
  publicAvatar: z.boolean(),
});

async function readState(id: string, config: MascotConfig | null): Promise<MascotState> {
  const rewards = await getNeonDb()
    .select()
    .from(mascotRewards)
    .where(eq(mascotRewards.userId, id));
  return {
    ...(config || defaultMascot),
    points: rewards.reduce((sum, reward) => sum + reward.points, 0),
    owned: rewards
      .filter((r) => r.source.startsWith("unlock:"))
      .map((r) => r.source.slice(7) as Accessory),
  };
}

export async function getMascot() {
  const user = await requireUser();
  return readState(
    user.id,
    user.mascotConfig || { ...defaultMascot, publicAvatar: !user.avatarObjectId && !user.avatarUrl }
  );
}

export async function saveMascot(input: MascotConfig) {
  const user = await requireUser();
  const config = settings.parse(input);
  const state = await readState(user.id, user.mascotConfig);
  if (config.equipped.some((item) => !state.owned.includes(item)))
    throw new Error("Unlock this accessory first.");
  if (
    new Set(config.equipped.map((item) => accessories[item].slot)).size !== config.equipped.length
  ) {
    throw new Error("Choose one accessory per slot.");
  }
  await getNeonDb().update(users).set({ mascotConfig: config }).where(eq(users.id, user.id));
  return { ...state, ...config };
}

export async function unlockMascot(input: Accessory) {
  const user = await requireUser();
  const item = accessory.parse(input);
  return getNeonDb().transaction(async (tx) => {
    const [profile] = await tx.select().from(users).where(eq(users.id, user.id)).for("update");
    const rewards = await tx.select().from(mascotRewards).where(eq(mascotRewards.userId, user.id));
    const owned = rewards
      .filter((r) => r.source.startsWith("unlock:"))
      .map((r) => r.source.slice(7) as Accessory);
    const points = rewards.reduce((sum, reward) => sum + reward.points, 0);
    if (owned.includes(item))
      return {
        ...(profile.mascotConfig || {
          ...defaultMascot,
          publicAvatar: !profile.avatarObjectId && !profile.avatarUrl,
        }),
        owned,
        points,
      };
    if (points < accessories[item].cost) throw new Error("Not enough reward points.");
    await tx
      .insert(mascotRewards)
      .values({ userId: user.id, source: "unlock:" + item, points: -accessories[item].cost });
    return {
      ...(profile.mascotConfig || {
        ...defaultMascot,
        publicAvatar: !profile.avatarObjectId && !profile.avatarUrl,
      }),
      owned: [...owned, item],
      points: points - accessories[item].cost,
    };
  });
}
