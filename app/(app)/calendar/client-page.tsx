"use client";

import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { getUserIncompleteTasks } from "@/lib/client-queries";
// import { getMyMeetings } from "@/lib/client-queries";
import CalendarBoard from "@/components/CalendarBoard";

export default function CalendarPage() {
  const [result, loading, queryError] = useWorkspaceQuery("my-tasks:", () =>
    getUserIncompleteTasks()
  );
  /* const [meetings, meetingsLoading, meetingsError] = useWorkspaceQuery(
    "my-meetings",
    getMyMeetings
  ); */
  const tasks = result?.success ? result.tasks || [] : [];
  const error =
    queryError?.message ||
    (result && !result.success ? result.message || "Failed to load deadlines" : null);

  return (
    <CalendarBoard
      loading={loading}
      error={error}
      tasks={tasks}
      // meetings={meetings}
      // meetingsLoading={meetingsLoading}
      // meetingsError={meetingsError}
    />
  );
}
