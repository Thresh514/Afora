import "server-only";
import { reclaimOverdueTasks } from "../data/jobs";
export async function runAutoDropOverdueTasks(executedBy = "system", groupIds?: string[]) {
  const current = new Date().toISOString();
  const today = current.slice(0, 10);
  const grace = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
  if (groupIds && !groupIds.length) return { success: true, tasksProcessed: 0 };
  return reclaimOverdueTasks(executedBy, current, today, grace, groupIds);
}
