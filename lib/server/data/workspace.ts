import { defaultMascot, mascotImage, type MascotConfig } from "@/lib/mascot";
import "server-only";
import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { getNeonDb } from "@/lib/neon/db";
import {
  users,
  userOnboarding,
  groupMemberships,
  groups,
  teams,
  teamAssignments,
  stages,
  tasks,
  stageProgress,
  taskComments,
  teamAnalyses,
} from "@/database/postgres/drizzle-schema";
import type { Comment, Organization, Project, Stage, Task, UserOrgData } from "@/types/types";

export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const now = () => new Date().toISOString();
export const isoTimestamp = (value: string) => new Date(value).toISOString();
export const normalizeEmail = (value: string) => value.trim().toLowerCase();
export const fileUrl = (id: string | null | undefined) => (id ? `/api/files/${id}` : "");
export const avatarUrl = (user: {
  id?: string | null;
  avatarObjectId: string | null;
  avatarUrl: string | null;
  updatedAt?: string | null;
  mascotConfig?: MascotConfig | null;
}) => {
  if (user.mascotConfig?.publicAvatar) return mascotImage(user.mascotConfig);
  const uploaded = fileUrl(user.avatarObjectId);
  if (uploaded) return uploaded;
  if (user.avatarUrl && user.id) {
    const version = user.updatedAt ? `?v=${encodeURIComponent(user.updatedAt)}` : "";
    return `/api/avatars/${user.id}${version}`;
  }
  return user.avatarUrl || (user.mascotConfig === null ? mascotImage(defaultMascot) : "");
};

export async function findUser(email: string) {
  return getNeonDb().query.users.findFirst({ where: eq(users.email, normalizeEmail(email)) });
}

export async function resolveGroup(id: string) {
  const db = getNeonDb();
  return db.query.groups.findFirst({
    where: uuidPattern.test(id)
      ? or(eq(groups.id, id), eq(groups.legacyDocumentId, id))
      : eq(groups.legacyDocumentId, id),
  });
}

export async function resolveTeam(id: string) {
  return getNeonDb().query.teams.findFirst({
    where: uuidPattern.test(id)
      ? or(eq(teams.id, id), eq(teams.legacyDocumentId, id))
      : eq(teams.legacyDocumentId, id),
  });
}

export async function findUserById(id: string) {
  return getNeonDb().query.users.findFirst({ where: eq(users.id, id) });
}
export async function findGroupMembership(groupId: string, userId: string) {
  return getNeonDb().query.groupMemberships.findFirst({
    where: and(eq(groupMemberships.groupId, groupId), eq(groupMemberships.userId, userId)),
  });
}
export async function findTeamAssignment(teamId: string, membershipId: string) {
  return getNeonDb().query.teamAssignments.findFirst({
    where: and(eq(teamAssignments.teamId, teamId), eq(teamAssignments.membershipId, membershipId)),
  });
}
export async function findStage(teamId: string, stageId: string) {
  const legacy = sql<boolean>`split_part(${stages.legacyDocumentPath}, '/', 4) = ${stageId}`;
  return getNeonDb().query.stages.findFirst({
    where: and(
      eq(stages.teamId, teamId),
      eq(stages.sourceMissing, false),
      uuidPattern.test(stageId) ? or(eq(stages.id, stageId), legacy) : legacy
    ),
  });
}
export async function findTask(stageId: string, taskId: string) {
  const legacy = sql<boolean>`split_part(${tasks.legacyDocumentPath}, '/', 6) = ${taskId}`;
  return getNeonDb().query.tasks.findFirst({
    where: and(
      eq(tasks.stageId, stageId),
      uuidPattern.test(taskId) ? or(eq(tasks.id, taskId), legacy) : legacy
    ),
  });
}

export async function groupPeople(groupId: string) {
  return getNeonDb()
    .select({ membership: groupMemberships, user: users, onboarding: userOnboarding })
    .from(groupMemberships)
    .innerJoin(users, eq(groupMemberships.userId, users.id))
    .leftJoin(userOnboarding, eq(userOnboarding.userId, users.id))
    .where(eq(groupMemberships.groupId, groupId));
}

export async function teamPeople(teamId: string) {
  return getNeonDb()
    .select({ membership: groupMemberships, user: users, onboarding: userOnboarding })
    .from(teamAssignments)
    .innerJoin(groupMemberships, eq(teamAssignments.membershipId, groupMemberships.id))
    .innerJoin(users, eq(groupMemberships.userId, users.id))
    .leftJoin(userOnboarding, eq(userOnboarding.userId, users.id))
    .where(eq(teamAssignments.teamId, teamId));
}

type Membership = typeof groupMemberships.$inferSelect;
type Onboarding = typeof userOnboarding.$inferSelect;
export function groupResponses(membership: Membership): string[] {
  const answers = [
    membership.hardSkills,
    membership.communicationStyle,
    membership.teamPreferences,
    membership.extremePreferences,
    membership.availability ? JSON.stringify(membership.availability) : membership.availabilityText,
  ];
  return answers.some(Boolean) ? answers.map((answer) => answer || "") : [];
}
export function appResponses(onboarding: Onboarding | null): string[] {
  if (!onboarding) return [];
  return onboarding.softSkills || onboarding.targetIndustries
    ? [
        onboarding.softSkills?.join(",") || "",
        onboarding.targetIndustries?.join(",") || "",
        onboarding.aspirations || "",
      ]
    : onboarding.legacyResponses || [];
}

export function membershipDto(
  group: typeof groups.$inferSelect,
  membership: Membership,
  email: string
): UserOrgData {
  return {
    orgId: group.id,
    groupId: group.id,
    membershipId: membership.id,
    orgTitle: group.title,
    role: membership.role,
    starred: Boolean(membership.starred),
    userId: membership.userId,
    email,
    createdAt: membership.joinedAt ? isoTimestamp(membership.joinedAt) : "",
    projOnboardingSurveyResponse: groupResponses(membership),
  };
}

export async function groupDto(access: {
  group: typeof groups.$inferSelect;
  membership: Membership;
}): Promise<Organization> {
  const people = await groupPeople(access.group.id);
  return {
    id: access.group.id,
    title: access.group.title,
    description: access.group.description,
    backgroundImage: fileUrl(access.group.backgroundObjectId) || access.group.backgroundUrl || "",
    role: access.membership.role,
    allowMemberTeamCreation: Boolean(access.group.allowMemberTeamCreation),
    admins: people
      .filter((p) => p.membership.role === "admin")
      .flatMap((p) => (p.user.email ? [p.user.email] : [])),
    members: people
      .filter((p) => p.membership.role === "member")
      .flatMap((p) => (p.user.email ? [p.user.email] : [])),
  };
}

type TeamPerson = Awaited<ReturnType<typeof teamPeople>>[number];
function formatTeam(
  team: typeof teams.$inferSelect,
  groupRole: "admin" | "member",
  people: TeamPerson[],
  groupAdmins: string[],
  analysis: boolean,
  counts?: { total: number; completed: number }
): Project {
  return {
    id: team.id,
    teamId: team.id,
    groupId: team.groupId,
    projId: team.id,
    orgId: team.groupId,
    title: team.title,
    description: team.description || "",
    projectType: team.teamType || "",
    teamSize: team.teamSize || 3,
    createdAt: isoTimestamp(team.createdAt),
    members: people.flatMap((p) => (p.user.email ? [p.user.email] : [])),
    analysisMembers: people
      .filter((p) => p.membership.role !== "admin" || p.user.allowGroupEvaluation)
      .flatMap((p) => (p.user.email ? [p.user.email] : [])),
    admins: [],
    adminsAsUsers: [],
    groupRole,
    groupAdmins,
    teamCharterResponse: team.charterAnswers || [],
    hasTeamAnalysis: analysis,
    taskCounts: counts,
  };
}

async function groupAdminEmails(groupId: string) {
  const people = await groupPeople(groupId);
  return people
    .filter((p) => p.membership.role === "admin")
    .flatMap((p) => (p.user.email ? [p.user.email] : []));
}

export async function teamDto(
  team: typeof teams.$inferSelect,
  role: "admin" | "member"
): Promise<Project> {
  const [people, groupAdmins, analysis] = await Promise.all([
    teamPeople(team.id),
    groupAdminEmails(team.groupId),
    getNeonDb().query.teamAnalyses.findFirst({
      where: eq(teamAnalyses.teamId, team.id),
      columns: { id: true },
    }),
  ]);
  return formatTeam(team, role, people, groupAdmins, Boolean(analysis));
}

export async function listTeamDtos(
  groupId: string,
  membershipId: string,
  role: "admin" | "member"
) {
  const db = getNeonDb();
  const [all, ownRows, groupAdmins] = await Promise.all([
    db.query.teams.findMany({ where: eq(teams.groupId, groupId), orderBy: asc(teams.title) }),
    db.query.teamAssignments.findMany({ where: eq(teamAssignments.membershipId, membershipId) }),
    groupAdminEmails(groupId),
  ]);
  const own = new Set(ownRows.map((a) => a.teamId));
  const visible = all.filter((team) => role === "admin" || own.has(team.id));
  if (!visible.length) return [];
  const ids = visible.map((team) => team.id);
  const [people, analysis, counts] = await Promise.all([
    db
      .select({
        teamId: teamAssignments.teamId,
        membership: groupMemberships,
        user: users,
        onboarding: userOnboarding,
      })
      .from(teamAssignments)
      .innerJoin(groupMemberships, eq(teamAssignments.membershipId, groupMemberships.id))
      .innerJoin(users, eq(groupMemberships.userId, users.id))
      .leftJoin(userOnboarding, eq(userOnboarding.userId, users.id))
      .where(inArray(teamAssignments.teamId, ids)),
    db
      .selectDistinct({ teamId: teamAnalyses.teamId })
      .from(teamAnalyses)
      .where(inArray(teamAnalyses.teamId, ids)),
    db
      .select({
        teamId: stages.teamId,
        total: sql<number>`coalesce(sum(${stageProgress.totalTasks}),0)::int`,
        completed: sql<number>`coalesce(sum(${stageProgress.tasksCompleted}),0)::int`,
      })
      .from(stages)
      .innerJoin(stageProgress, eq(stages.id, stageProgress.stageId))
      .where(inArray(stages.teamId, ids))
      .groupBy(stages.teamId),
  ]);
  const peopleByTeam = new Map<string, TeamPerson[]>();
  for (const { teamId, ...person } of people) {
    const list = peopleByTeam.get(teamId) || [];
    list.push(person);
    peopleByTeam.set(teamId, list);
  }
  const analyzed = new Set(analysis.map((row) => row.teamId));
  const countsByTeam = new Map(
    counts.map((row) => [row.teamId, { total: row.total, completed: row.completed }])
  );
  return visible.map((team) =>
    formatTeam(
      team,
      role,
      peopleByTeam.get(team.id) || [],
      groupAdmins,
      analyzed.has(team.id),
      countsByTeam.get(team.id) || { total: 0, completed: 0 }
    )
  );
}

export async function getStageDtos(teamId: string): Promise<Stage[]> {
  const db = getNeonDb();
  const list = await db
    .select({
      stage: stages,
      totalTasks: stageProgress.totalTasks,
      tasksCompleted: stageProgress.tasksCompleted,
    })
    .from(stages)
    .leftJoin(stageProgress, eq(stages.id, stageProgress.stageId))
    .where(and(eq(stages.teamId, teamId), eq(stages.sourceMissing, false)))
    .orderBy(asc(stages.position));
  return list.map(({ stage, totalTasks, tasksCompleted }) => ({
    id: stage.id,
    title: stage.title || "",
    order: stage.position || 0,
    totalTasks: totalTasks || 0,
    tasksCompleted: tasksCompleted || 0,
  }));
}

export function taskDto(task: typeof tasks.$inferSelect, assignee?: string | null): Task {
  return {
    id: task.id,
    stageId: task.stageId,
    assigneeId: task.assigneeId,
    assigneeEmail: assignee || "",
    softDeadline: task.softDeadline,
    hardDeadline: task.hardDeadline,
    position: task.position,
    progress: task.progress,
    title: task.title,
    description: task.description,
    soft_deadline: task.softDeadline || "",
    hard_deadline: task.hardDeadline || "",
    assignee: assignee || "",
    assignment_reason: task.assignmentReason || "",
    order: task.position,
    isCompleted: task.status === "completed",
    completion_percentage: task.progress,
    points: task.points,
    status: task.status,
    assignedAt: task.assignedAt ? isoTimestamp(task.assignedAt) : undefined,
    assigned_at: task.assignedAt ? isoTimestamp(task.assignedAt) : undefined,
    completedAt: task.completedAt ? isoTimestamp(task.completedAt) : undefined,
    completed_at: task.completedAt ? isoTimestamp(task.completedAt) : undefined,
    canBeReassigned: task.canBeReassigned,
    can_be_reassigned: task.canBeReassigned,
    auto_dropped_at: task.autoDroppedAt ? isoTimestamp(task.autoDroppedAt) : undefined,
  };
}

export async function getTaskDtos(stageIds: string[]): Promise<(Task & { stage_id: string })[]> {
  if (!stageIds.length) return [];
  const list = await getNeonDb()
    .select({ task: tasks, assignee: users.email })
    .from(tasks)
    .leftJoin(users, eq(tasks.assigneeId, users.id))
    .where(inArray(tasks.stageId, stageIds))
    .orderBy(asc(tasks.position));
  return list.map(({ task, assignee }) => ({ ...taskDto(task, assignee), stage_id: task.stageId }));
}

export async function commentsForTask(taskId: string, isPublic: boolean): Promise<Comment[]> {
  const list = await getNeonDb()
    .select({ comment: taskComments, author: users })
    .from(taskComments)
    .leftJoin(users, eq(taskComments.authorId, users.id))
    .where(
      and(
        eq(taskComments.taskId, taskId),
        eq(taskComments.visibility, isPublic ? "public" : "private")
      )
    )
    .orderBy(asc(taskComments.postedAt));
  return list.map(({ comment, author }) => ({
    msgId: comment.id,
    message: comment.message,
    time: isoTimestamp(comment.postedAt),
    uid: author?.displayName?.trim() || author?.email || "",
    authorImage: author ? avatarUrl(author) : "",
  }));
}
