import { z } from "zod";

export const workspacePreferencePatch = z
  .object({
    theme: z.enum(["light", "dark", "system"]).nullable(),
    taskReminders: z.boolean(),
    groupUpdates: z.boolean(),
    calendarView: z.enum(["day", "week", "month"]),
    weekStartsOn: z.union([z.literal(0), z.literal(1)]),
    timeFormat: z.enum(["12h", "24h"]),
    showDailyQuest: z.boolean(),
    dailyQuestReminder: z.boolean(),
  })
  .partial()
  .strict();

export type WorkspacePreferencePatch = z.infer<typeof workspacePreferencePatch>;
export type WorkspacePreferences = Required<WorkspacePreferencePatch>;

export const DEFAULT_WORKSPACE_PREFERENCES: WorkspacePreferences = {
  theme: null,
  taskReminders: true,
  groupUpdates: true,
  calendarView: "month",
  weekStartsOn: 0,
  timeFormat: "12h",
  showDailyQuest: true,
  dailyQuestReminder: true,
};

export const WORKSPACE_PREFERENCES_QUERY = "preferences:workspace";

export function notificationPreferenceKey(type: string) {
  if (type === "deadline") return "taskReminders";
  if (type === "follow") return "groupUpdates";
  return null;
}

export function timeFormatPattern(
  timeFormat: WorkspacePreferences["timeFormat"],
  hourOnly = false
) {
  if (timeFormat === "24h") return "HH:mm";
  return hourOnly ? "h a" : "h:mm a";
}
