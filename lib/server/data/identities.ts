import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { getNeonDb } from "@/lib/neon/db";
import { authIdentities, notifications, users } from "@/database/postgres/drizzle-schema";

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
        .values({ email, displayName: displayName || email, avatarUrl: avatarUrl || null })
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
        avatarUrl:
          existing.avatarObjectId ||
          (existing.avatarUrl && !existing.avatarUrl.startsWith("https://img.clerk.com/"))
            ? existing.avatarUrl
            : avatarUrl || null,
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
