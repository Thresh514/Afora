import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getNeonDb } from "@/lib/neon/db";
import {
  groups,
  groupMemberships,
  storageObjects,
  users,
  taskAttachments,
  tasks,
  stages,
  teams,
} from "@/database/postgres/drizzle-schema";

export async function listTaskAttachments(taskId: string) {
  return getNeonDb().query.taskAttachments.findMany({ where: eq(taskAttachments.taskId, taskId) });
}
export async function insertTaskAttachment(attachment: typeof taskAttachments.$inferInsert) {
  await getNeonDb().insert(taskAttachments).values(attachment).onConflictDoNothing();
}
export async function findStorageObject(id: string) {
  return getNeonDb().query.storageObjects.findFirst({ where: eq(storageObjects.id, id) });
}
export async function isGroupBackground(id: string, groupIds: string[]) {
  if (!groupIds.length) return false;
  const rows = await getNeonDb()
    .select({ id: groups.id })
    .from(groups)
    .where(and(eq(groups.backgroundObjectId, id), inArray(groups.id, groupIds)))
    .limit(1);
  return rows.length > 0;
}
export async function isSharedAvatar(id: string, groupIds: string[]) {
  if (!groupIds.length) return false;
  const rows = await getNeonDb()
    .select({ id: users.id })
    .from(users)
    .innerJoin(groupMemberships, eq(users.id, groupMemberships.userId))
    .where(and(eq(users.avatarObjectId, id), inArray(groupMemberships.groupId, groupIds)))
    .limit(1);
  return rows.length > 0;
}
export async function listAttachmentLocations(id: string) {
  return getNeonDb()
    .select({ filename: taskAttachments.filename, teamId: teams.id, groupId: teams.groupId })
    .from(taskAttachments)
    .innerJoin(tasks, eq(taskAttachments.taskId, tasks.id))
    .innerJoin(stages, eq(tasks.stageId, stages.id))
    .innerJoin(teams, eq(stages.teamId, teams.id))
    .where(and(eq(taskAttachments.storageObjectId, id), eq(stages.sourceMissing, false)));
}

export async function insertStorageObject(metadata: typeof storageObjects.$inferInsert) {
  const [object] = await getNeonDb().insert(storageObjects).values(metadata).returning();
  return object;
}
export async function registerStorageObject(metadata: typeof storageObjects.$inferInsert) {
  const [row] = await getNeonDb()
    .insert(storageObjects)
    .values(metadata)
    .onConflictDoNothing({
      target: [storageObjects.destinationBucket, storageObjects.destinationKey],
    })
    .returning();
  if (row) return row;
  if (!metadata.destinationBucket || !metadata.destinationKey)
    throw new Error("Uploaded file is missing its destination");
  const existing = await getNeonDb().query.storageObjects.findFirst({
    where: and(
      eq(storageObjects.destinationBucket, metadata.destinationBucket),
      eq(storageObjects.destinationKey, metadata.destinationKey)
    ),
  });
  if (!existing || existing.sha256 !== metadata.sha256)
    throw new Error("Uploaded file already exists with different content");
  return existing;
}
