export const PRIORITIES = [
  { id: 0, title: "Urgent" },
  { id: 2, title: "Not Urgent" },
] as const;
export type TaskPriority = (typeof PRIORITIES)[number]["id"];
export type PrioritizedTask = {
  id: string;
  title: string;
  hard_deadline: string;
  soft_deadline: string;
  priority?: number | null;
  priorityRank?: number | null;
};

export function taskDeadline(task: PrioritizedTask) {
  return [task.hard_deadline, task.soft_deadline].filter(Boolean).sort()[0] || "";
}

export function taskPriority(
  task: PrioritizedTask,
  today = new Date().toISOString().slice(0, 10)
): TaskPriority {
  if (task.priority === 0 || task.priority === 1) return 0;
  if (task.priority === 2 || task.priority === 3) return 2;
  const deadline = taskDeadline(task);
  return deadline && deadline <= today ? 0 : 2;
}

export function compareTasks(a: PrioritizedTask, b: PrioritizedTask) {
  return (
    taskPriority(a) - taskPriority(b) ||
    (a.priorityRank ?? Infinity) - (b.priorityRank ?? Infinity) ||
    (taskDeadline(a) || "9999").localeCompare(taskDeadline(b) || "9999") ||
    a.title.localeCompare(b.title) ||
    a.id.localeCompare(b.id)
  );
}
