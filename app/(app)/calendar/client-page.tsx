"use client";

import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { getUserIncompleteTasks } from "@/lib/client-queries";
import CalendarBoard from "@/components/CalendarBoard";

export default function CalendarPage() {
  const [result, loading, queryError] = useWorkspaceQuery("my-tasks:", () =>
    getUserIncompleteTasks()
  );
  const tasks = result?.success ? result.tasks || [] : [];
  const error =
    queryError?.message ||
    (result && !result.success ? result.message || "Failed to load deadlines" : null);

  return <CalendarBoard loading={loading} error={error} tasks={tasks} />;
}
