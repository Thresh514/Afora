import "server-only";
import {
  appendGeneratedStages,
  replaceStages,
  insertTask,
  deleteTaskRows,
  patchTask,
  insertComment,
  insertSubmission,
  listSubmissions,
  listUserIncompleteTaskRows,
} from "../data/tasks";
import { getUserMemberships } from "../data/groups";
import {
  getStageDtos,
  getTaskDtos,
  normalizeEmail,
  isoTimestamp,
  now,
  taskDto,
  teamPeople,
} from "@/lib/server/data/workspace";
import { GeneratedTasks, Stage, UserTaskWithContext } from "@/types/types";
import { runAutoDropOverdueTasks } from "@/lib/server/services/jobs";

import {
  assertTaskAssignee,
  assertTaskAssigneeOrAdmin,
  requireStage,
  requireTask,
  requireTeam,
  requireUser,
} from "@/lib/server/authorization";
import { perform, nonempty, deadlines, positivePoints, ensureUnlocked } from "./shared";
import { plainNotificationText } from "@/lib/utils";
import { notifyEach, notifyUser, personName, taskLink, teamLink } from "./notifications";

export async function updateStagesTasks(projId: string, structure: GeneratedTasks) {
  return perform(async () => {
    const a = await requireTeam(projId);
    if (!structure?.stages?.length) throw new Error("No stages generated");
    const people = await teamPeople(a.team.id);
    const participants = new Map(
      people
        .filter(
          (p) => p.user.email && (p.membership.role !== "admin" || p.user.allowTaskAssignment)
        )
        .map((p) => [p.user.email!, p.user.id])
    );
    const generated = structure.stages.map((stage) => ({
      title: nonempty(stage.stage_name, "Stage name"),
      tasks: stage.tasks.map((task) => {
        const assigneeId = task.assigned_member
          ? participants.get(normalizeEmail(task.assigned_member))
          : undefined;
        return {
          title: nonempty(task.task_name, "Task title"),
          description: task.task_description || "",
          assigneeId: assigneeId || null,
          assignmentReason: task.assignment_reason || null,
          status: assigneeId ? ("assigned" as const) : ("available" as const),
          progress: 0,
          points: 10,
          assignedAt: assigneeId ? now() : null,
          ...deadlines(task.soft_deadline, task.hard_deadline),
        };
      }),
    }));
    const created = await appendGeneratedStages(a.team.id, generated);
    const assigned = new Map<string, typeof created>();
    for (const task of created) {
      if (!task.assigneeId || task.assigneeId === a.user.id) continue;
      const list = assigned.get(task.assigneeId) || [];
      list.push(task);
      assigned.set(task.assigneeId, list);
    }
    await notifyEach(
      [...assigned.entries()].map(([userId, tasksForUser]) => ({
        userId,
        notification:
          tasksForUser.length === 1
            ? {
                type: "assignment",
                title: "New task assigned",
                description: `"${tasksForUser[0].title}" in ${a.team.title} was assigned to you.`,
                link: taskLink(a.group.id, a.team.id, tasksForUser[0].stageId, tasksForUser[0].id),
              }
            : {
                type: "assignment",
                title: "New tasks assigned",
                description: `You were assigned ${tasksForUser.length} tasks in ${a.team.title}.`,
                link: teamLink(a.group.id, a.team.id),
              },
      }))
    );
    return {};
  });
}

export async function updateStages(projId: string, updates: Stage[], deleteIds: string[]) {
  return perform(async () => {
    const a = await requireTeam(projId);
    await replaceStages(
      a.team.id,
      updates.map((stage) => ({ ...stage, title: nonempty(stage.title, "Stage title") })),
      deleteIds
    );
    return {};
  });
}

export async function createTask(
  projId: string,
  stageId: string,
  title: string,
  description: string,
  soft: string,
  hard: string,
  points: number
) {
  return perform(async () => {
    const a = await requireStage(projId, stageId);
    const task = await insertTask(a.stage.id, {
      title: nonempty(title, "Task title"),
      description,
      status: "available",
      progress: 0,
      points: positivePoints(points),
      ...deadlines(soft, hard),
    });
    return { taskId: task.id };
  });
}

export async function deleteTask(projId: string, stageId: string, taskId: string) {
  return perform(async () => {
    const a = await requireTask(projId, stageId, taskId);
    assertTaskAssigneeOrAdmin(a, "Not authorized to delete task");
    if (!(await deleteTaskRows(a.task.id, a.membership.role === "admin" ? undefined : a.user.id)))
      throw new Error("Task changed or was removed");
    return {};
  });
}

export async function updateTask(
  projId: string,
  stageId: string,
  taskId: string,
  title: string,
  description: string,
  soft: string,
  hard: string,
  points?: number,
  progress?: number
) {
  return perform(async () => {
    const a = await requireTask(projId, stageId, taskId);
    assertTaskAssigneeOrAdmin(a, "Not authorized to edit task");
    if (progress !== undefined && progress !== a.task.progress)
      throw new Error("Update task progress using the progress action");
    const nextDeadlines = deadlines(soft, hard);
    const changed = await patchTask(
      a.task.id,
      {
        title: nonempty(title, "Task title"),
        description,
        ...nextDeadlines,
        ...(points !== undefined ? { points: positivePoints(points) } : {}),
        updatedAt: now(),
      },
      a.membership.role === "admin" ? {} : { assigneeId: a.user.id }
    );
    if (!changed) throw new Error("Task changed or was removed");
    const softChanged = (a.task.softDeadline || null) !== nextDeadlines.softDeadline;
    const hardChanged = (a.task.hardDeadline || null) !== nextDeadlines.hardDeadline;
    if (a.task.assigneeId && (softChanged || hardChanged)) {
      const parts = [
        softChanged
          ? `soft deadline ${a.task.softDeadline || "none"} → ${nextDeadlines.softDeadline || "none"}`
          : "",
        hardChanged
          ? `hard deadline ${a.task.hardDeadline || "none"} → ${nextDeadlines.hardDeadline || "none"}`
          : "",
      ].filter(Boolean);
      await notifyUser(
        a.task.assigneeId,
        {
          type: "deadline",
          title: "Task deadline updated",
          description: `"${a.task.title}" in ${a.team.title}: ${parts.join("; ")}.`,
          link: taskLink(a.group.id, a.team.id, a.stage.id, a.task.id),
        },
        a.user.id
      );
    }
    return {};
  });
}

export async function getStageLockStatus(projId: string) {
  const a = await requireTeam(projId);
  const list = await getStageDtos(a.team.id);
  const locked: boolean[] = [];
  let previousIncomplete = false;
  for (const stage of list) {
    locked[stage.order] = previousIncomplete;
    previousIncomplete ||= stage.tasksCompleted < stage.totalTasks;
  }
  return locked;
}

export async function assignTask(
  projId: string,
  stageId: string,
  taskId: string,
  assigneeEmail: string
) {
  return perform(async () => {
    const a = await requireTask(projId, stageId, taskId);
    await ensureUnlocked(a.team.id, a.stage.id);
    const target = (await teamPeople(a.team.id)).find(
      (p) => p.user.email === normalizeEmail(assigneeEmail)
    );
    if (!target) throw new Error("Assignee must be a team participant");
    if (target.user.id !== a.user.id && a.membership.role !== "admin")
      throw new Error("Only group admins may assign other members");
    if (a.task.assigneeId === target.user.id && a.task.status !== "completed")
      return { message: "Task already assigned" };
    const changed = await patchTask(
      a.task.id,
      {
        assigneeId: target.user.id,
        status: "assigned",
        progress: 0,
        assignedAt: now(),
        completedAt: null,
        canBeReassigned: true,
        autoDroppedAt: null,
        updatedAt: now(),
      },
      { status: "available", participant: { teamId: a.team.id, userId: target.user.id } }
    );
    if (!changed) throw new Error("Task is no longer available");
    await notifyUser(
      target.user.id,
      {
        type: "assignment",
        title: "New task assigned",
        description: `"${a.task.title}" in ${a.team.title} was assigned to you by ${personName(a.user)}.`,
        link: taskLink(a.group.id, a.team.id, a.stage.id, a.task.id),
      },
      a.user.id
    );
    return { message: "Task assigned successfully" };
  });
}

export async function completeTaskWithProgress(
  projId: string,
  stageId: string,
  taskId: string,
  progress = 100
) {
  return perform(async () => {
    const a = await requireTask(projId, stageId, taskId);
    await ensureUnlocked(a.team.id, a.stage.id);
    assertTaskAssignee(a);
    if (!Number.isInteger(progress) || progress < 0 || progress > 100)
      throw new Error("Invalid progress");
    const changed = await patchTask(
      a.task.id,
      {
        status: progress === 100 ? "completed" : "in_progress",
        progress,
        completedAt: progress === 100 ? now() : null,
        updatedAt: now(),
      },
      { assigneeId: a.user.id, notStatus: "completed" }
    );
    if (!changed) throw new Error("Task is already completed or reassigned");
    return {
      points_earned: progress === 100 ? changed.points : 0,
      message: progress === 100 ? "Task completed successfully" : "Progress updated",
    };
  });
}

export async function restartTaskProgress(projId: string, stageId: string, taskId: string) {
  return perform(async () => {
    const a = await requireTask(projId, stageId, taskId);
    const changed = await patchTask(
      a.task.id,
      { status: "in_progress", progress: 0, completedAt: null, updatedAt: now() },
      { assigneeId: a.user.id, status: "completed" }
    );
    if (!changed) throw new Error("Only your completed task can be restarted");
    return { message: "Task restarted at 0%" };
  });
}

export async function setTaskComplete(
  projId: string,
  stageId: string,
  taskId: string,
  isCompleted: boolean
) {
  return isCompleted
    ? completeTaskWithProgress(projId, stageId, taskId)
    : restartTaskProgress(projId, stageId, taskId);
}

export async function unassignTask(projId: string, stageId: string, taskId: string) {
  return perform(async () => {
    const a = await requireTask(projId, stageId, taskId);
    assertTaskAssigneeOrAdmin(a, "Not authorized to unassign task");
    const changed = await patchTask(
      a.task.id,
      {
        assigneeId: null,
        status: "available",
        progress: 0,
        assignedAt: null,
        completedAt: null,
        updatedAt: now(),
      },
      {
        notStatus: "completed",
        ...(a.membership.role === "admin" ? {} : { assigneeId: a.user.id }),
      }
    );
    if (!changed) throw new Error("Completed tasks cannot be unassigned");
    await notifyUser(
      a.task.assigneeId,
      {
        type: "assignment",
        title: "Task unassigned",
        description: `You are no longer assigned to "${a.task.title}" in ${a.team.title}.`,
        link: taskLink(a.group.id, a.team.id, a.stage.id, a.task.id),
      },
      a.user.id
    );
    return { message: "Task returned to pool" };
  });
}

export async function reassignTask(projId: string, stageId: string, taskId: string, email: string) {
  return perform(async () => {
    const a = await requireTask(projId, stageId, taskId);
    const target = (await teamPeople(a.team.id)).find(
      (p) => p.user.email === normalizeEmail(email)
    );
    if (!target) throw new Error("Assignee must be a team participant");
    if (
      a.membership.role !== "admin" &&
      (target.user.id !== a.user.id ||
        !a.task.canBeReassigned ||
        !a.task.softDeadline ||
        Date.parse(a.task.softDeadline) >= Date.now())
    )
      throw new Error("Task is not eligible for reassignment");
    if (a.task.assigneeId === target.user.id && a.task.status !== "completed")
      return { message: "Task already assigned" };
    if (!a.task.assigneeId) throw new Error("Task is no longer assigned");
    const previousAssigneeId = a.task.assigneeId;
    const changed = await patchTask(
      a.task.id,
      {
        assigneeId: target.user.id,
        status: "assigned",
        progress: 0,
        assignedAt: now(),
        completedAt: null,
        autoDroppedAt: null,
        updatedAt: now(),
      },
      {
        assigneeId: a.task.assigneeId,
        notStatus: "completed",
        participant: { teamId: a.team.id, userId: target.user.id },
      }
    );
    if (!changed) throw new Error("Task changed or completed");
    const link = taskLink(a.group.id, a.team.id, a.stage.id, a.task.id);
    await notifyUser(
      target.user.id,
      {
        type: "assignment",
        title: "New task assigned",
        description: `"${a.task.title}" in ${a.team.title} was assigned to you by ${personName(a.user)}.`,
        link,
      },
      a.user.id
    );
    await notifyUser(
      previousAssigneeId,
      {
        type: "assignment",
        title: "Task reassigned",
        description: `"${a.task.title}" in ${a.team.title} was reassigned to someone else.`,
        link,
      },
      a.user.id
    );
    return { message: "Task reassigned" };
  });
}

export async function postComment(
  isPublic: boolean,
  projId: string,
  stageId: string,
  taskId: string,
  message: string
) {
  const a = await requireTask(projId, stageId, taskId);
  if (!isPublic) assertTaskAssigneeOrAdmin(a, "Private comment unavailable");
  const text = nonempty(message, "Comment");
  await insertComment({
    taskId: a.task.id,
    authorId: a.user.id,
    visibility: isPublic ? "public" : "private",
    message: text,
    postedAt: now(),
  });
  if (isPublic && a.task.assigneeId) {
    const plain = plainNotificationText(text);
    const snippet = plain.length > 140 ? `${plain.slice(0, 137)}...` : plain;
    await notifyUser(
      a.task.assigneeId,
      {
        type: "message",
        title: "New comment on your task",
        description: `${personName(a.user)} commented on "${a.task.title}": ${snippet}`,
        link: taskLink(a.group.id, a.team.id, a.stage.id, a.task.id),
      },
      a.user.id
    );
  }
  return { success: true };
}

export async function submitTask(projId: string, stageId: string, taskId: string, content: string) {
  return perform(async () => {
    const a = await requireTask(projId, stageId, taskId);
    assertTaskAssignee(a);
    const s = await insertSubmission({
      taskId: a.task.id,
      authorId: a.user.id,
      content: nonempty(content, "Submission"),
      submittedAt: now(),
    });
    return { submission_id: s.id };
  });
}

export async function getTaskSubmissions(projId: string, stageId: string, taskId: string) {
  return perform(async () => {
    const a = await requireTask(projId, stageId, taskId);
    const data = await listSubmissions(a.task.id);
    return {
      data: data.map(({ submission, email }) => ({
        id: submission.id,
        content: submission.content,
        user_email: email,
        submitted_at: isoTimestamp(submission.submittedAt),
      })),
    };
  });
}

export async function allTeamTasks(projId: string) {
  const a = await requireTeam(projId);
  return { a, list: await getTaskDtos((await getStageDtos(a.team.id)).map((s) => s.id)) };
}

export async function getOverdueTasks(projId: string) {
  return perform(async () => {
    const { list } = await allTeamTasks(projId);
    const data = list.filter(
      (t) =>
        t.assignee && !t.isCompleted && t.soft_deadline && Date.parse(t.soft_deadline) < Date.now()
    );
    return { data, tasks: data };
  });
}

export async function getAvailableTasks(projId: string) {
  return perform(async () => {
    const { list } = await allTeamTasks(projId);
    const data = list.filter((t) => t.status === "available");
    return { data, tasks: data };
  });
}

export async function getUserIncompleteTasks(
  searchQuery?: string
): Promise<{ success: boolean; tasks?: UserTaskWithContext[]; message?: string }> {
  return perform(async () => {
    const user = await requireUser();
    const search = searchQuery?.trim().toLowerCase();
    const rows = await listUserIncompleteTaskRows(user.id);
    const result = rows.map(({ task, stage, team, group, preference }) => ({
      priority: preference?.priority ?? null,
      priorityRank: preference?.rank ?? null,
      ...taskDto(task, user.email),
      projId: team.id,
      stageId: stage.id,
      orgId: group.id,
      projectTitle: team.title,
      stageTitle: stage.title || undefined,
    }));
    return {
      tasks: search
        ? result.filter((t) =>
            [t.title, t.description, t.projectTitle, t.stageTitle].some((s) =>
              s?.toLowerCase().includes(search)
            )
          )
        : result,
    };
  });
}

export async function autoDropOverdueTasks() {
  const user = await requireUser();
  const memberships = await getUserMemberships(user.id, "admin");
  if (!memberships.length) throw new Error("Group admin permission required");
  return runAutoDropOverdueTasks(
    user.email || user.id,
    memberships.map((m) => m.groupId)
  );
}
