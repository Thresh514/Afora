"use client";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUser } from "@/lib/auth-client";
import { getDailyQuest } from "@/lib/client-queries";
import { completeDailyQuest, dismissDailyQuest } from "@/actions/actions";
import { questDay, type DailyQuest } from "@/lib/daily-quest";
import { workspaceQueryKey } from "@/lib/workspace-query-client";
import { useWorkspaceQuery } from "./useWorkspaceQuery";

export function useDailyQuest(enabled = true) {
  const { user } = useUser();
  const [clock, setClock] = useState<{ timeZone: string; day: string } | null>(null);
  useEffect(() => {
    function refresh() {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const day = questDay(timeZone);
      setClock((current) =>
        current?.day === day && current.timeZone === timeZone ? current : { timeZone, day }
      );
    }
    refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const key = enabled && clock ? `daily-quest:${clock.day}:${clock.timeZone}` : null;
  const [quest, loading, error] = useWorkspaceQuery(key, () => getDailyQuest(clock!.timeZone));
  const client = useQueryClient();
  const scope = user?.id || user?.email;
  async function update(next: DailyQuest) {
    if (!key || !scope) return;
    const queryKey = workspaceQueryKey(scope, key);
    await client.cancelQueries({ queryKey, exact: true });
    client.setQueryData(queryKey, next);
    void client.invalidateQueries({ queryKey, exact: true });
  }
  async function skip() {
    if (!clock || !quest) return;
    const result = await dismissDailyQuest(clock.timeZone, quest.day);
    if (!result.success || !result.quest) throw new Error(result.message || "Unable to skip quest");
    await update(result.quest);
  }
  async function complete(good: string[], bad: string[], teamRating: number) {
    if (!clock || !quest) throw new Error("Quest is not ready");
    const result = await completeDailyQuest(clock.timeZone, quest.day, good, bad, teamRating);
    if (!result.success || !result.quest)
      throw new Error(result.message || "Unable to complete quest");
    await update(result.quest);
    if (scope) void client.invalidateQueries({ queryKey: workspaceQueryKey(scope, "mascot") });
  }
  return {
    quest: quest?.day === clock?.day ? quest : undefined,
    loading: !clock || loading,
    error,
    skip,
    complete,
  };
}
