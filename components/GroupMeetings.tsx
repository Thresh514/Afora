"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { getGroupMeetings } from "@/lib/client-queries";
import { saveMeeting, deleteMeeting } from "@/lib/client-actions";
import { type Meeting, type MeetingInput } from "@/lib/meetings";
import toast from "react-hot-toast";

const defaults = (): MeetingInput => ({
  teamId: null,
  title: "Daily Meeting",
  startsAt: format(new Date(Date.now() + 3600000), "yyyy-MM-dd'T'HH:mm"),
  durationMinutes: 30,
  recurrence: "daily",
  prompts: [
    { label: "Good things", count: 3 },
    { label: "Bad things", count: 3 },
  ],
});

export default function GroupMeetings({
  groupId,
  admin,
  teams,
}: {
  groupId: string;
  admin: boolean;
  teams?: { id?: string; teamId?: string; projId: string; title: string }[];
}) {
  const [meetings, loading, error] = useWorkspaceQuery(`group-meetings:${groupId}`, () =>
    getGroupMeetings(groupId)
  );
  const [editing, setEditing] = useState<string | null | undefined>(undefined);
  const [meetingType, setMeetingType] = useState<"group" | "team">("group");
  const [form, setForm] = useState<MeetingInput>(defaults);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Meeting | null>(null);

  function open(meeting?: Meeting) {
    setForm(
      meeting
        ? { ...meeting, startsAt: format(new Date(meeting.startsAt), "yyyy-MM-dd'T'HH:mm") }
        : defaults()
    );
    setMeetingType(meeting?.teamId ? "team" : "group");
    setEditing(meeting?.id ?? null);
  }

  async function submit() {
    setBusy(true);
    try {
      if (meetingType === "team" && !form.teamId) throw new Error("Select a team");
      const result = await saveMeeting(groupId, editing ?? null, {
        ...form,
        teamId: meetingType === "team" ? form.teamId : null,
        startsAt: new Date(form.startsAt).toISOString(),
      });
      if (!result.success) throw new Error(result.message);
      toast.success("Meeting saved");
      setEditing(undefined);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save meeting");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    try {
      const result = await deleteMeeting(groupId, deleting.id);
      if (!result.success) throw new Error(result.message);
      toast.success("Meeting canceled");
      setDeleting(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to cancel meeting");
    } finally {
      setBusy(false);
    }
  }

  const list = meetings || [];
  const originalMeeting = list.find((meeting) => meeting.id === editing);
  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-medium">Meetings</h2>
        {admin && <Button onClick={() => open()}>Add meeting</Button>}
      </div>
      {loading ? (
        <p>Loading meetings…</p>
      ) : error ? (
        <p className="text-destructive">{error.message}</p>
      ) : !list.length ? (
        <p className="text-sm text-muted-foreground">No meetings scheduled.</p>
      ) : (
        list.map((meeting) => (
          <div
            key={meeting.id}
            className="flex flex-wrap justify-between items-center gap-2 border-t border-border pt-3"
          >
            <div>
              <p className="font-medium">{meeting.title}</p>
              <p className="text-xs text-muted-foreground">
                {meeting.teamId ? `Team · ${meeting.teamTitle}` : "Group · All members"}
              </p>
              <p className="text-sm text-muted-foreground">
                {format(new Date(meeting.startsAt), "MMM d, yyyy · h:mm a")} ·{" "}
                {meeting.durationMinutes} min · {meeting.recurrence}
              </p>
              <p className="text-xs text-muted-foreground">
                {meeting.prompts.map((p) => `${p.count} ${p.label}`).join(" · ") ||
                  "Check-in disabled"}
              </p>
            </div>
            {admin && (
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => open(meeting)}>
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => setDeleting(meeting)}
                >
                  Cancel meeting
                </Button>
              </div>
            )}
          </div>
        ))
      )}
      <Dialog
        open={editing !== undefined}
        onOpenChange={(open) => {
          if (!open && !busy) setEditing(undefined);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit meeting" : "Schedule meeting"}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <fieldset className="space-y-2 text-sm" disabled={Boolean(editing) || busy}>
              <legend>Meeting type</legend>
              <div className="flex items-center gap-6">
                {(["group", "team"] as const).map((type) => (
                  <label
                    key={type}
                    className="flex cursor-pointer items-center gap-2 has-[:disabled]:cursor-default has-[:disabled]:opacity-70"
                  >
                    <input
                      type="radio"
                      name="meeting-type"
                      value={type}
                      checked={meetingType === type}
                      onChange={() => {
                        setMeetingType(type);
                        setForm({ ...form, teamId: null });
                      }}
                      className="h-4 w-4 accent-primary"
                    />
                    {type === "group" ? "Group" : "Team"}
                  </label>
                ))}
              </div>
              <span className="block text-xs text-muted-foreground">
                Meeting type is permanent after creation.
              </span>
            </fieldset>
            {meetingType === "team" && (
              <label className="block text-sm space-y-1">
                Team
                <select
                  className="block w-full rounded-md border border-input bg-background p-2"
                  required
                  value={form.teamId || ""}
                  onChange={(e) => setForm({ ...form, teamId: e.target.value || null })}
                >
                  <option value="">Select a team</option>
                  {teams?.map((team) => {
                    const id = team.teamId || team.id || team.projId;
                    return (
                      <option key={id} value={id}>
                        {team.title}
                      </option>
                    );
                  })}
                  {!teams && originalMeeting?.teamId && (
                    <option value={originalMeeting.teamId}>{originalMeeting.teamTitle}</option>
                  )}
                </select>
                {teams?.length === 0 && (
                  <span className="block text-xs text-muted-foreground">
                    Create a team before scheduling a Team meeting.
                  </span>
                )}
                {originalMeeting?.teamId && originalMeeting.teamId !== form.teamId && (
                  <span className="block text-xs text-muted-foreground">
                    Changing the team updates calendars for both teams and sends notifications.
                    Check-ins for the new team start fresh.
                  </span>
                )}
              </label>
            )}
            <label className="block text-sm space-y-1">
              Title
              <Input
                required
                maxLength={160}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <label className="block text-sm space-y-1">
              First meeting (your local time)
              <Input
                type="datetime-local"
                required
                value={form.startsAt}
                onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              />
            </label>
            <label className="block text-sm space-y-1">
              Duration (minutes)
              <Input
                type="number"
                required
                min={1}
                max={1440}
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
              />
            </label>
            <label className="block text-sm space-y-1">
              Repeat
              <select
                className="block w-full rounded-md border border-input bg-background p-2"
                value={form.recurrence}
                onChange={(e) =>
                  setForm({ ...form, recurrence: e.target.value as MeetingInput["recurrence"] })
                }
              >
                <option value="once">Once</option>
                <option value="daily">Every day</option>
                <option value="weekly">Every week</option>
              </select>
            </label>
            {form.recurrence !== "once" && (
              <p className="text-xs text-muted-foreground">
                Recurring meetings keep the same UTC time.
              </p>
            )}
            <div className="space-y-2">
              <h3 className="text-sm font-medium">Pre-meeting check-in</h3>
              <p className="text-xs text-muted-foreground">
                Customize prompts and requested entries. Remove all prompts to disable check-in.
              </p>
              {form.prompts.map((prompt, index) => (
                <div className="flex gap-2" key={index}>
                  <Input
                    aria-label="Prompt"
                    required
                    maxLength={120}
                    value={prompt.label}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        prompts: form.prompts.map((p, i) =>
                          i === index ? { ...p, label: e.target.value } : p
                        ),
                      })
                    }
                  />
                  <Input
                    aria-label="Entry count"
                    className="w-20"
                    type="number"
                    required
                    min={1}
                    max={10}
                    value={prompt.count}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        prompts: form.prompts.map((p, i) =>
                          i === index ? { ...p, count: Number(e.target.value) } : p
                        ),
                      })
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setForm({ ...form, prompts: form.prompts.filter((_, i) => i !== index) })
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                disabled={form.prompts.length >= 10}
                onClick={() =>
                  setForm({ ...form, prompts: [...form.prompts, { label: "", count: 3 }] })
                }
              >
                Add prompt
              </Button>
            </div>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save and notify members"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleting(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel {deleting?.title}?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            All occurrences and their check-ins will be removed. Affected{" "}
            {deleting?.teamId ? "team" : "group"} members will be notified.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={busy} onClick={() => setDeleting(null)}>
              Keep meeting
            </Button>
            <Button variant="destructive" disabled={busy} onClick={remove}>
              Cancel meeting
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
