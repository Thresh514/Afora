import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { getUserMemberships } from "./data/groups";
import {
  findStorageObject,
  isGroupBackground,
  isSharedAvatar,
  listAttachmentLocations,
} from "./data/files";
import { getCurrentUserIdentity } from "@/lib/auth";
import {
  findUserById,
  findUser,
  findGroupMembership,
  findTeamAssignment,
  findStage,
  findTask,
  resolveGroup,
  resolveTeam,
  uuidPattern,
} from "./data/workspace";
import { ServiceError } from "./errors";

type AuthenticatedUser = NonNullable<Awaited<ReturnType<typeof findUserById>>>;
const actorContext = new AsyncLocalStorage<AuthenticatedUser>();

export async function requireUser(): Promise<AuthenticatedUser> {
  const current = actorContext.getStore();
  if (current) return current;
  const identity = await getCurrentUserIdentity();
  if (!identity?.email) throw new ServiceError("Unauthorized", 401);
  const user = uuidPattern.test(identity.id)
    ? await findUserById(identity.id)
    : await findUser(identity.email);
  if (!user) throw new ServiceError("User profile not found", 401);
  return user;
}
/** Reuse a verified actor only within a single server request. */
export async function withAuthenticatedUser<T>(operation: () => Promise<T>) {
  const actor = await requireUser();
  return actorContext.run(actor, operation);
}
export async function requireGroup(id: string, admin = false) {
  const user = await requireUser();
  const group = await resolveGroup(id);
  if (!group) throw new ServiceError("Group not found", 404);
  const membership = await findGroupMembership(group.id, user.id);
  if (!membership || (admin && membership.role !== "admin"))
    throw new ServiceError("You do not have permission to access this group", 403);
  return { user, group, membership };
}
export async function requireTeam(id: string, admin = false) {
  const team = await resolveTeam(id);
  if (!team) throw new ServiceError("Team not found", 404);
  const access = await requireGroup(team.groupId, admin);
  const assignment = await findTeamAssignment(team.id, access.membership.id);
  if (!assignment && access.membership.role !== "admin")
    throw new ServiceError("You do not have permission to access this team", 403);
  return { ...access, team, assignment };
}
export async function requireStage(teamId: string, stageId: string, admin = false) {
  const access = await requireTeam(teamId, admin);
  const stage = await findStage(access.team.id, stageId);
  if (!stage) throw new ServiceError("Stage not found", 404);
  return { ...access, stage };
}
export async function requireTask(teamId: string, stageId: string, taskId: string, admin = false) {
  const access = await requireStage(teamId, stageId, admin);
  const task = await findTask(access.stage.id, taskId);
  if (!task) throw new ServiceError("Task not found", 404);
  return { ...access, task };
}

type TaskAccess = Awaited<ReturnType<typeof requireTask>>;
export function assertTaskAssignee(access: TaskAccess, message = "Task is not assigned to you") {
  if (access.task.assigneeId !== access.user.id) throw new ServiceError(message, 403);
}
export function assertTaskAssigneeOrAdmin(access: TaskAccess, message: string) {
  if (access.membership.role !== "admin" && access.task.assigneeId !== access.user.id)
    throw new ServiceError(message, 403);
}
export async function requireDownloadableFile(id: string) {
  const actor = await requireUser();
  const notFound = new ServiceError("Not found", 404);
  if (!uuidPattern.test(id)) throw notFound;
  const object = await findStorageObject(id);
  if (!object) throw notFound;
  const memberships = await getUserMemberships(actor.id);
  const groupIds = memberships.map((m) => m.groupId);
  if (
    actor.avatarObjectId === id ||
    (await isGroupBackground(id, groupIds)) ||
    (await isSharedAvatar(id, groupIds))
  )
    return { object };
  for (const attachment of await listAttachmentLocations(id)) {
    const membership = memberships.find((m) => m.groupId === attachment.groupId);
    if (
      membership &&
      (membership.role === "admin" || (await findTeamAssignment(attachment.teamId, membership.id)))
    )
      return { object, filename: attachment.filename };
  }
  throw notFound;
}
