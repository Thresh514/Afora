import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { authRecoveryCodes as codes, users } from "@/database/postgres/drizzle-schema";
import { getNeonDb } from "@/lib/neon/db";
import { normalizeRecoveryCode, recoveryCodeScheme } from "@/lib/recovery-code";
import { now } from "./workspace";

const hashCode = (code: string) => createHash("sha256").update(code).digest("hex");

export function createRecoveryCode() {
  const securityCode = randomBytes(16).toString("hex").toUpperCase();
  return {
    securityCode,
    record: {
      codeHash: hashCode(securityCode),
      hashScheme: "sha256",
      issuedAt: now(),
      usedAt: null,
      revokedAt: null,
      failedAttempts: 0,
      attemptWindowStartedAt: null,
    },
  };
}

export async function replaceRecoveryCode(userId: string) {
  const { securityCode, record } = createRecoveryCode();
  await getNeonDb()
    .insert(codes)
    .values({ userId, ...record })
    .onConflictDoUpdate({ target: codes.userId, set: record });
  return securityCode;
}

export async function redeemRecoveryCode(input: unknown, legacyEmail: unknown) {
  if (typeof input !== "string" || input.length > 128) return null;
  const code = normalizeRecoveryCode(input);
  const scheme = recoveryCodeScheme(code);
  if (!scheme) return null;

  const email =
    typeof legacyEmail === "string" && legacyEmail.length <= 254
      ? legacyEmail.trim().toLowerCase()
      : "";
  if (scheme === "legacy_sha256" && !email.includes("@")) return null;

  const active = and(
    eq(codes.userId, users.id),
    eq(users.profileState, "profile"),
    eq(codes.hashScheme, scheme),
    isNull(codes.usedAt),
    isNull(codes.revokedAt)
  );
  const matches = eq(codes.codeHash, hashCode(code));
  const timestamp = sql<string>`statement_timestamp()`;
  const profile = {
    id: users.id,
    email: users.email,
    displayName: users.displayName,
    avatarUrl: users.avatarUrl,
    avatarObjectId: users.avatarObjectId,
    updatedAt: users.updatedAt,
    usedAt: codes.usedAt,
  };

  if (scheme === "sha256") {
    // The unused check and update are one operation, even across concurrent requests.
    const [user] = await getNeonDb()
      .update(codes)
      .set({ usedAt: timestamp })
      .from(users)
      .where(and(active, matches))
      .returning(profile);
    return user ?? null;
  }

  // Legacy codes are shorter: allow five attempts per account per 15-minute window.
  // Count failed attempts in the same statement so parallel requests share the limit.
  const newWindow = sql`${codes.attemptWindowStartedAt} is null or
    ${codes.attemptWindowStartedAt} <= ${timestamp} - interval '15 minutes'`;
  const [user] = await getNeonDb()
    .update(codes)
    .set({
      usedAt: sql`case when ${matches} then ${timestamp} else null end`,
      failedAttempts: sql`case when ${matches} then 0 when ${newWindow} then 1
        else ${codes.failedAttempts} + 1 end`,
      attemptWindowStartedAt: sql`case when ${matches} then null when ${newWindow}
        then ${timestamp} else ${codes.attemptWindowStartedAt} end`,
    })
    .from(users)
    .where(and(active, eq(users.email, email), or(newWindow, sql`${codes.failedAttempts} < 5`)))
    .returning(profile);
  return user?.usedAt ? user : null;
}
