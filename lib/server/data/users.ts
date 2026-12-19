import "server-only";
import { eq, inArray } from "drizzle-orm";
import { getNeonDb } from "@/lib/neon/db";
import {
  authRecoveryCodes,
  groupMemberships,
  users,
  userContacts,
  userOnboarding,
} from "@/database/postgres/drizzle-schema";

export async function getSharedUserIds(groupIds: string[]) {
  if (!groupIds.length) return [];
  return getNeonDb()
    .select({ id: groupMemberships.userId })
    .from(groupMemberships)
    .where(inArray(groupMemberships.groupId, groupIds));
}
export async function findUsersByEmail(emails: string[]) {
  return emails.length
    ? getNeonDb().query.users.findMany({ where: inArray(users.email, emails) })
    : [];
}
export async function getUserOnboarding(userId: string) {
  return getNeonDb().query.userOnboarding.findFirst({ where: eq(userOnboarding.userId, userId) });
}
export async function saveOnboarding(
  userId: string,
  contact: Omit<typeof userContacts.$inferInsert, "userId">,
  survey: Omit<typeof userOnboarding.$inferInsert, "userId">,
  code: Omit<typeof authRecoveryCodes.$inferInsert, "userId">
) {
  await getNeonDb().transaction(async (tx) => {
    await tx
      .insert(userContacts)
      .values({ userId, ...contact })
      .onConflictDoUpdate({ target: userContacts.userId, set: contact });
    await tx
      .insert(userOnboarding)
      .values({ userId, ...survey })
      .onConflictDoUpdate({ target: userOnboarding.userId, set: survey });
    await tx
      .insert(authRecoveryCodes)
      .values({ userId, ...code })
      .onConflictDoUpdate({ target: authRecoveryCodes.userId, set: code });
  });
}
export async function updateUser(id: string, changes: Partial<typeof users.$inferInsert>) {
  await getNeonDb().update(users).set(changes).where(eq(users.id, id));
}
