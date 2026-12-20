import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { getNeonDb } from "@/lib/neon/db";
import { authIdentities, notifications, users } from "@/database/postgres/drizzle-schema";

function googleAvatarUrl(url?: string | null) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".googleusercontent.com"))
      return url;
    parsed.search = "";
    return `${parsed.origin}${parsed.pathname.replace(/=s\d+-c$/, "")}=s256-c`;
  } catch {
    return url;
  }
}

function nextAvatarUrl(
  existing: { avatarObjectId: string | null; avatarUrl: string | null },
  googleUrl?: string | null
) {
  if (existing.avatarObjectId) return existing.avatarUrl;
  const incoming = googleAvatarUrl(googleUrl);
  const current = existing.avatarUrl;
  if (!current) return incoming;
  if (current.startsWith("https://img.clerk.com/")) return incoming || current;
  if (current.includes("googleusercontent.com")) return incoming || current;
  return current;
}

export async function linkGoogleIdentity(
  email: string,
  providerSubject: string,
  displayName?: string | null,
  avatarUrl?: string | null
) {
  return getNeonDb().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`google:${providerSubject}`}))`);
    const identity = await tx.query.authIdentities.findFirst({
      where: and(
        eq(authIdentities.provider, "google"),
        eq(authIdentities.providerSubject, providerSubject)
      ),
    });
    let existing = identity
      ? await tx.query.users.findFirst({ where: eq(users.id, identity.userId) })
      : await tx.query.users.findFirst({ where: eq(users.email, email) });
    if (identity && !existing) throw new Error("Google identity is missing its Afora profile");
    const emailOwner = await tx.query.users.findFirst({ where: eq(users.email, email) });
    if (existing && emailOwner && emailOwner.id !== existing.id)
      throw new Error("This email is linked to another Afora account");
    let created = false;
    if (!existing) {
      const [inserted] = await tx
        .insert(users)
        .values({
          email,
          displayName: displayName || email,
          avatarUrl: googleAvatarUrl(avatarUrl),
        })
        .onConflictDoNothing({ target: users.email })
        .returning();
      existing = inserted || (await tx.query.users.findFirst({ where: eq(users.email, email) }));
      created = Boolean(inserted);
    }
    if (!existing) throw new Error("Unable to create account");
    const other = await tx.query.authIdentities.findFirst({
      where: and(eq(authIdentities.userId, existing.id), eq(authIdentities.provider, "google")),
    });
    if (other && other.providerSubject !== providerSubject)
      throw new Error("This Afora account is linked to another Google account");
    await tx
      .insert(authIdentities)
      .values({
        provider: "google",
        providerSubject: providerSubject,
        userId: existing.id,
      })
      .onConflictDoNothing();
    const linked = await tx.query.authIdentities.findFirst({
      where: and(eq(authIdentities.userId, existing.id), eq(authIdentities.provider, "google")),
    });
    if (linked?.providerSubject !== providerSubject)
      throw new Error("This Afora account is linked to another Google account");
    const [updated] = await tx
      .update(users)
      .set({
        email,
        profileState: "profile",
        displayName: existing.displayName || displayName || email,
        avatarUrl: nextAvatarUrl(existing, avatarUrl),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, existing.id))
      .returning();
    if (created)
      await tx.insert(notifications).values({
        userId: updated.id,
        type: "welcome",
        title: "Welcome to Afora!",
        description: "This is where you can view updates about your tasks and teams.",
      });
    return updated;
  });
}
