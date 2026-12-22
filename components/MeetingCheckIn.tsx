"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { getMeetingCheckIns } from "@/lib/client-queries";
import { saveMeetingCheckIn } from "@/lib/client-actions";
import { meetingAudience, type MeetingOccurrence } from "@/lib/meetings";
import toast from "react-hot-toast";

export default function MeetingCheckIn({
  occurrence,
  close,
}: {
  occurrence: MeetingOccurrence;
  close: () => void;
}) {
  const { meeting, startsAt } = occurrence;
  const [data, loading, error] = useWorkspaceQuery(
    `meeting-check-in:${meeting.id}:${startsAt}:${meeting.scopeVersion}`,
    () => getMeetingCheckIns(meeting.id, startsAt, meeting.scopeVersion)
  );
  const [draft, setDraft] = useState<string[][] | null>(null);
  const [busy, setBusy] = useState(false);
  const own = data?.entries.find((entry) => entry.userId === data.userId);
  const answers =
    draft ??
    meeting.prompts.map((prompt, index) =>
      Array.from({ length: prompt.count }, (_, i) =>
        own?.answers[index]?.label === prompt.label ? own.answers[index].values[i] || "" : ""
      )
    );
  const closed = Date.parse(startsAt) <= Date.now();

  async function save() {
    setBusy(true);
    try {
      const result = await saveMeetingCheckIn(meeting.id, startsAt, meeting.scopeVersion, answers);
      if (!result.success) throw new Error(result.message);
      toast.success("Check-in saved");
      setDraft(null);
      close();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save check-in");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{meeting.title}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {meetingAudience(meeting)} · {format(new Date(startsAt), "EEE, MMM d · h:mm a")} ·{" "}
          {meeting.durationMinutes} min
        </p>
        {loading ? (
          <p>Loading check-ins…</p>
        ) : error ? (
          <p className="text-destructive">{error.message}</p>
        ) : (
          <>
            {!meeting.prompts.length ? (
              <p className="text-sm text-muted-foreground">Check-in is disabled.</p>
            ) : closed ? (
              <p className="text-sm text-muted-foreground">Check-in is closed.</p>
            ) : (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save();
                }}
              >
                <p className="text-sm text-muted-foreground">
                  Your answers are shared with {meeting.teamId ? "team" : "group"} members for
                  discussion.
                </p>
                {meeting.prompts.map((prompt, index) => (
                  <fieldset key={index} className="space-y-2">
                    <legend className="font-medium text-sm">{prompt.label}</legend>
                    {answers[index].map((value, i) => (
                      <Textarea
                        key={i}
                        aria-label={`${prompt.label} ${i + 1}`}
                        placeholder={`${i + 1}. ${prompt.label}`}
                        rows={2}
                        required
                        maxLength={2000}
                        value={value}
                        onChange={(e) =>
                          setDraft(
                            answers.map((row, r) =>
                              r === index
                                ? row.map((answer, c) => (c === i ? e.target.value : answer))
                                : row
                            )
                          )
                        }
                      />
                    ))}
                  </fieldset>
                ))}
                <Button disabled={busy}>
                  {busy ? "Saving…" : own ? "Update check-in" : "Submit check-in"}
                </Button>
              </form>
            )}
            {Boolean(data?.entries.length) && (
              <section className="space-y-3 border-t border-border pt-3">
                <h3 className="font-medium">Meeting check-ins</h3>
                {data?.entries.map((entry) => (
                  <div key={entry.userId} className="rounded-md bg-muted p-3 text-sm space-y-2">
                    <p className="font-medium">
                      {entry.userId === data.userId ? "You" : entry.name || "Member"}
                    </p>
                    {entry.answers.map((answer, index) => (
                      <div key={index}>
                        <p className="text-muted-foreground">{answer.label}</p>
                        <ol className="list-decimal pl-5">
                          {answer.values.map((value, i) => (
                            <li key={i} className="whitespace-pre-wrap break-words">
                              {value}
                            </li>
                          ))}
                        </ol>
                      </div>
                    ))}
                  </div>
                ))}
              </section>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
