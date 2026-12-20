import "server-only";
import { ensureUnlocked } from "./shared";
import { listTaskAttachments, insertTaskAttachment } from "../data/files";
import { updateGroup } from "../data/groups";
import { requireDownloadableFile, assertTaskAssignee } from "../authorization";
import { readStorageObjectBytes, signedDownload } from "@/lib/neon/files";
import { createUploadUrl, newUploadKey, registerUpload, safeFilename } from "@/lib/neon/files";
import { fileUrl } from "@/lib/server/data/workspace";
import { requireGroup, requireTask } from "@/lib/server/authorization";

const imageTypes = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);
async function taskUploadAccess(teamId: string, stageId: string, taskId: string) {
  const a = await requireTask(teamId, stageId, taskId);
  assertTaskAssignee(a, "Only the task assignee can submit files to an open task");
  if (a.task.status === "completed")
    throw new Error("Only the task assignee can submit files to an open task");
  await ensureUnlocked(a.team.id, a.stage.id);
  return a;
}
export async function getTaskFiles(teamId: string, stageId: string, taskId: string) {
  const a = await requireTask(teamId, stageId, taskId);
  const list = await listTaskAttachments(a.task.id);
  return list.map((f) => ({
    id: f.storageObjectId,
    name: f.filename,
    url: fileUrl(f.storageObjectId),
  }));
}
export async function prepareTaskFileUpload(
  teamId: string,
  stageId: string,
  taskId: string,
  name: string,
  type: string,
  size: number
) {
  const a = await taskUploadAccess(teamId, stageId, taskId);
  const key = newUploadKey(`tasksSubmission/${a.task.id}/${a.user.id}`, name);
  return { key, url: await createUploadUrl(key, type, size) };
}
export async function finishTaskFileUpload(
  teamId: string,
  stageId: string,
  taskId: string,
  key: string,
  name: string,
  type: string,
  size: number
) {
  const a = await taskUploadAccess(teamId, stageId, taskId);
  if (!key.startsWith(`tasksSubmission/${a.task.id}/${a.user.id}/`))
    throw new Error("Invalid upload path");
  const file = await registerUpload(key, size, type);
  await insertTaskAttachment({
    storageObjectId: file.id,
    taskId: a.task.id,
    uploaderId: a.user.id,
    filename: safeFilename(name),
    uploadedAt: new Date().toISOString(),
  });
  return { id: file.id, url: fileUrl(file.id) };
}
export async function prepareGroupImageUpload(
  groupId: string,
  name: string,
  type: string,
  size: number
) {
  const a = await requireGroup(groupId, true);
  if (!imageTypes.has(type)) throw new Error("Choose a JPEG, PNG, GIF, or WebP image");
  const key = newUploadKey(`backgroundImages/${a.group.id}/${a.user.id}`, name);
  return { key, url: await createUploadUrl(key, type, size) };
}
export async function finishGroupImageUpload(
  groupId: string,
  key: string,
  type: string,
  size: number
) {
  const a = await requireGroup(groupId, true);
  if (!key.startsWith(`backgroundImages/${a.group.id}/${a.user.id}/`) || !imageTypes.has(type))
    throw new Error("Invalid image upload");
  const file = await registerUpload(key, size, type);
  await updateGroup(a.group.id, { backgroundObjectId: file.id, backgroundUrl: null });
  return { url: fileUrl(file.id) };
}

export async function getFileDownload(id: string) {
  const { object, filename } = await requireDownloadableFile(id);
  return signedDownload(object, filename);
}

export async function getServedFile(id: string) {
  const { object, filename } = await requireDownloadableFile(id);
  const contentType = object.contentType || "";
  if (!filename && contentType.startsWith("image/")) {
    return {
      kind: "image" as const,
      bytes: await readStorageObjectBytes(object),
      contentType,
      sha256: object.sha256,
    };
  }
  return { kind: "redirect" as const, url: await signedDownload(object, filename) };
}
