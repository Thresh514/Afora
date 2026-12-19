import "server-only";
import { listDeadlineReminderTasks, reclaimOverdueTasks } from "../data/jobs";
import { notifyOnce, notifyUser, taskLink } from "./notifications";

function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export async function runDeadlineReminders() {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = addDays(today, 1);
  const list = await listDeadlineReminderTasks(today, tomorrow);
  for (const task of list) {
    if (!task.assigneeId) continue;
    const link = taskLink(task.groupId, task.teamId, task.stageId, task.id);
    if (task.softDeadline === today || task.softDeadline === tomorrow) {
      const when = task.softDeadline === today ? "today" : "tomorrow";
      await notifyOnce(task.assigneeId, {
        type: "deadline",
        title: `Soft deadline ${when}`,
        description: `"${task.title}" in ${task.teamTitle} has a soft deadline ${when} (${task.softDeadline}). After this date the task may be reclaimed.`,
        link,
      });
    }
    if (task.hardDeadline === today || task.hardDeadline === tomorrow) {
      const when = task.hardDeadline === today ? "today" : "tomorrow";
      await notifyOnce(task.assigneeId, {
        type: "deadline",
        title: `Hard deadline ${when}`,
        description: `"${task.title}" in ${task.teamTitle} is due ${when} (${task.hardDeadline}).`,
        link,
      });
    }
  }
  return { success: true, remindersChecked: list.length };
}

export async function runAutoDropOverdueTasks(executedBy = "system", groupIds?: string[]) {
  const current = new Date().toISOString();
  const today = current.slice(0, 10);
  const grace = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
  if (groupIds && !groupIds.length) return { success: true, tasksProcessed: 0 };
  const result = await reclaimOverdueTasks(executedBy, current, today, grace, groupIds);
  for (const task of result.tasks) {
    await notifyUser(task.assigneeId, {
      type: "assignment",
      title: "Task returned to pool",
      description: `"${task.title}" was returned to the task pool after the soft deadline.`,
      link: taskLink(task.groupId, task.teamId, task.stageId, task.id),
    });
  }
  return {
    success: result.success,
    tasksProcessed: result.tasksProcessed,
    executedAt: result.executedAt,
  };
}
