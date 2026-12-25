"use client";

import { useTheme } from "next-themes";
import { type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAnimations } from "@/components/providers/AnimationContext";
import { useWorkspacePreferences } from "@/components/providers/WorkspacePreferencesProvider";
import type { WorkspacePreferences } from "@/lib/workspace-preferences";

type BooleanPreference = {
  [K in keyof WorkspacePreferences]: WorkspacePreferences[K] extends boolean ? K : never;
}[keyof WorkspacePreferences];

function PreferenceSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader className="border-b border-border px-5 py-5 sm:px-6">
        <CardTitle className="text-lg font-semibold tracking-tight">{title}</CardTitle>
      </CardHeader>
      <CardContent className="divide-y divide-border px-5 pb-0 pt-0 sm:px-6">
        {children}
      </CardContent>
    </Card>
  );
}

function PreferenceRow({
  id,
  label,
  description,
  children,
  grouped = false,
}: {
  id: string;
  label: string;
  description: string;
  children: ReactNode;
  grouped?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-4 sm:gap-6">
      <div className="min-w-0 flex-1 basis-48">
        <Label
          id={`${id}-label`}
          htmlFor={grouped ? undefined : id}
          className="text-sm font-medium text-foreground"
        >
          {label}
        </Label>
        <p id={`${id}-description`} className="mt-1 text-sm text-muted-foreground">
          {description}
        </p>
      </div>
      {children}
    </div>
  );
}

function PreferenceSegments<T extends string>({
  id,
  label,
  description,
  value,
  options,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  value: T;
  options: { value: T; label: string }[];
  disabled: boolean;
  onChange: (value: T) => void;
}) {
  const selectedIndex = options.findIndex((option) => option.value === value);
  return (
    <PreferenceRow id={id} label={label} description={description} grouped>
      <div
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-description`}
        className="relative isolate grid w-full grid-flow-col auto-cols-fr rounded-lg border border-border bg-muted p-1 sm:w-64"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-1 left-1 top-1 rounded-md bg-card motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out"
          style={{
            width: `calc((100% - 0.5rem) / ${options.length})`,
            transform: `translateX(${Math.max(selectedIndex, 0) * 100}%)`,
          }}
        />
        {options.map((option) => (
          <label key={option.value} className="relative min-w-0">
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={value === option.value}
              disabled={disabled}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span className="flex min-h-8 cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground peer-checked:text-brand peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-ring peer-focus-visible:outline-offset-2 peer-disabled:cursor-default peer-disabled:opacity-60 sm:text-sm">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </PreferenceRow>
  );
}

function PreferenceSwitch({
  id,
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <PreferenceRow id={id} label={label} description={description}>
      <Switch
        id={id}
        aria-describedby={`${id}-description`}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
        className="shrink-0"
      />
    </PreferenceRow>
  );
}

export default function WorkspacePreferenceSettings() {
  const { preferences, loading, saving, unavailable, update } = useWorkspacePreferences();
  const { theme } = useTheme();
  const { animationsEnabled, setAnimationsEnabled, loading: animationLoading } = useAnimations();
  const disabled = loading || saving || unavailable;
  const currentTheme =
    preferences.theme ?? (theme === "dark" || theme === "system" ? theme : "light");

  function toggle(
    key: BooleanPreference,
    label: string,
    description: string,
    additionallyDisabled = false
  ) {
    return (
      <PreferenceSwitch
        id={`preference-${key}`}
        label={label}
        description={description}
        checked={preferences[key]}
        disabled={disabled || additionallyDisabled}
        onChange={(value) => void update({ [key]: value })}
      />
    );
  }

  return (
    <div className="space-y-5">
      {unavailable && (
        <p
          role="alert"
          className="rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
        >
          Unable to load account preferences. Please try again later.
        </p>
      )}
      <PreferenceSection title="Appearance">
        <PreferenceSegments
          id="preference-theme"
          label="Theme"
          description="Choose how Afora looks on your devices."
          value={currentTheme}
          disabled={disabled}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
            { value: "system", label: "System" },
          ]}
          onChange={(theme) => void update({ theme })}
        />
        <PreferenceSwitch
          id="animation-switch"
          label="Celebration animations"
          description="Show confetti and animations when you complete tasks, claims, and surveys."
          checked={animationsEnabled}
          disabled={animationLoading}
          onChange={setAnimationsEnabled}
        />
      </PreferenceSection>
      <PreferenceSection title="Notifications">
        {toggle(
          "taskReminders",
          "Task reminders",
          "Receive deadline reminders and deadline updates in Afora."
        )}
        {toggle(
          "groupUpdates",
          "Group & project updates",
          "Receive notifications about group and project changes."
        )}
      </PreferenceSection>
      <PreferenceSection title="Workspace">
        <PreferenceSegments
          id="preference-calendar-view"
          label="Default calendar view"
          description="Choose the view shown when you open Calendar."
          value={preferences.calendarView}
          disabled={disabled}
          options={[
            { value: "day", label: "Day" },
            { value: "week", label: "Week" },
            { value: "month", label: "Month" },
          ]}
          onChange={(calendarView) => void update({ calendarView })}
        />
        <PreferenceSegments
          id="preference-week-start"
          label="Start of week"
          description="Choose the first day of your calendar week."
          value={preferences.weekStartsOn === 1 ? "monday" : "sunday"}
          disabled={disabled}
          options={[
            { value: "sunday", label: "Sunday" },
            { value: "monday", label: "Monday" },
          ]}
          onChange={(value) => void update({ weekStartsOn: value === "monday" ? 1 : 0 })}
        />
        <PreferenceSegments
          id="preference-time-format"
          label="Time format"
          description="Display calendar times using a 12-hour or 24-hour clock."
          value={preferences.timeFormat}
          disabled={disabled}
          options={[
            { value: "12h", label: "12-hour" },
            { value: "24h", label: "24-hour" },
          ]}
          onChange={(timeFormat) => void update({ timeFormat })}
        />
      </PreferenceSection>
      <PreferenceSection title="Daily Quest">
        {toggle(
          "showDailyQuest",
          "Show Daily Quest",
          "Show the Daily Quest card and sidebar indicator."
        )}
        {toggle(
          "dailyQuestReminder",
          "Daily Quest reminder",
          "Automatically open your daily reflection when you visit Home.",
          !preferences.showDailyQuest
        )}
      </PreferenceSection>
      {saving && (
        <p role="status" className="text-sm text-muted-foreground">
          Saving preference…
        </p>
      )}
    </div>
  );
}
