import "server-only";
import { updateUser } from "../data/users";

import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { requireUser } from "@/lib/server/authorization";
import { storeFile } from "@/lib/neon/files";
import { normalizePortfolioUrl } from "@/lib/portfolio-url";

const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(120).optional(),
  gender: z.enum(["Male", "Female", "Other"]).optional(),
  demographic: z
    .enum(["Middle/High School Student", "College Student", "Professional", "Personal"])
    .optional(),
  portfolioUrl: z.string().trim().max(500).optional(),
});

export async function updateUserProfile(input: {
  displayName?: string;
  gender?: string;
  demographic?: string;
  portfolioUrl?: string;
}) {
  const actor = await requireUser();
  const profile = profileSchema.parse(input);
  const { portfolioUrl, ...rest } = profile;
  await updateUser(actor.id, {
    ...rest,
    ...(portfolioUrl !== undefined
      ? { portfolioUrl: normalizePortfolioUrl(portfolioUrl) || null }
      : {}),
    updatedAt: new Date().toISOString(),
  });
}
export async function updateUserAvatar(formData: FormData | null) {
  const actor = await requireUser();
  let objectId: string | null = null;
  if (formData) {
    const avatar = formData.get("avatar");
    if (!(avatar instanceof File) || avatar.type !== "image/webp" || avatar.size > 750_000)
      throw new Error("Invalid profile photo");
    const bytes = Buffer.from(await avatar.arrayBuffer());
    if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP")
      throw new Error("Invalid profile photo");
    const prefix = `user-avatars/${createHash("sha256")
      .update(actor.email || actor.id)
      .digest("hex")}`;
    objectId = (await storeFile(`${prefix}/${randomUUID()}.webp`, bytes, "image/webp")).id;
  }
  await updateUser(actor.id, {
    ...(actor.mascotConfig ? { mascotConfig: { ...actor.mascotConfig, publicAvatar: false } } : {}),
    avatarObjectId: objectId,
    avatarUrl: objectId ? null : "",
    updatedAt: new Date().toISOString(),
  });
}
