"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Loader2, Shuffle } from "lucide-react";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { cn } from "@/lib/utils";
import {
  createMatchingDraft,
  matchingDestinationProblem,
  matchingUpdates,
  moveMatchingMember,
  sameMatchingMembers,
  type MatchingPreview,
  type MatchingSelection,
} from "@/lib/smart-matching-draft";
import { useProfileAvatarMap } from "@/hooks/useProfileAvatarMap";

export default function SmartMatchingPreview({
  preview,
  onApply,
  onClose,
}: {
  preview: MatchingPreview;
  onApply: (updates: ReturnType<typeof matchingUpdates>) => Promise<void>;
  onClose: () => void;
}) {
  const [initial] = useState(() => createMatchingDraft(preview));
  const [draft, setDraft] = useState(initial);
  const [selected, setSelected] = useState<MatchingSelection | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const previewEmails = useMemo(
    () => [
      ...new Set([
        ...preview.teams.flatMap((team) => team.currentMembers),
        ...preview.preview.flatMap((item) => item.proposedNewMembers),
        ...preview.remainingUnassignedMembers,
        ...Object.values(draft.teams).flat(),
        ...draft.unassigned,
      ]),
    ],
    [
      draft.teams,
      draft.unassigned,
      preview.preview,
      preview.remainingUnassignedMembers,
      preview.teams,
    ]
  );
  const { getName: memberName } = useProfileAvatarMap(previewEmails);

  const suggestions = new Map(preview.preview.map((item) => [item.projectId, item]));
  const originallyUnassigned = new Set([
    ...initial.unassigned,
    ...preview.preview.flatMap((item) => item.proposedNewMembers),
  ]);
  const assignedInDraft = new Set(Object.values(draft.teams).flat());
  const newlyAssigned = [...originallyUnassigned].filter((email) =>
    assignedInDraft.has(email)
  ).length;
  const updates = matchingUpdates(preview, draft);
  const hasRemovals = updates.some(({ members, expectedMembers }) =>
    expectedMembers.some((email) => !members.includes(email))
  );
  const scores = preview.preview.flatMap((item) =>
    item.aiMatchingScore === null ? [] : [item.aiMatchingScore]
  );
  const average = scores.length
    ? `${Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)}/100`
    : "—";

  function move(destination: string | null, title: string) {
    if (!selected || isSaving) return;
    const next = moveMatchingMember(preview, draft, selected, destination);
    if (next === draft) return;
    setDraft(next);
    setSelected(null);
    setError("");
    setAnnouncement(`${memberName(selected.email)} moved to ${title} in the preview.`);
  }

  function memberRow(email: string, source: string | null, badge?: string) {
    const pressed = selected?.email === email && selected.source === source;
    return (
      <li key={email}>
        <button
          type="button"
          disabled={isSaving}
          aria-pressed={pressed}
          onClick={() => setSelected(pressed ? null : { email, source })}
          className={cn(
            "pointer-events-auto flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-md px-2 py-1.5 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring",
            pressed ? "bg-brand/10 text-brand" : "hover:bg-muted"
          )}
        >
          <span className="min-w-0 break-all">{memberName(email)}</span>
          {badge && <span className="text-xs text-muted-foreground">{badge}</span>}
        </button>
      </li>
    );
  }

  function destinationCard(
    id: string | null,
    title: string,
    count: string,
    content: React.ReactNode
  ) {
    const blocked = selected && matchingDestinationProblem(preview, draft, selected, id);
    const canMove = Boolean(selected && !blocked && !isSaving);
    return (
      <section
        key={id ?? "unassigned"}
        className={cn(
          "relative min-w-0 rounded-lg border p-4",
          id === null ? "bg-muted/40" : "bg-card",
          canMove && "border-brand/60 hover:bg-brand/5 focus-within:border-brand"
        )}
      >
        {canMove && (
          <button
            type="button"
            aria-label={`Move to ${title}`}
            onClick={() => move(id, title)}
            className="absolute inset-0 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
          />
        )}
        <div className={cn(canMove && "pointer-events-none relative")}>
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 break-words font-semibold">{title}</h3>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{count}</span>
          </div>
          {selected && (
            <p
              className={cn(
                "mt-1 flex items-center gap-1 text-xs",
                canMove ? "text-brand" : "text-muted-foreground"
              )}
            >
              {canMove && <ArrowRight aria-hidden="true" className="h-3 w-3" />}
              {blocked ?? "Move here"}
            </p>
          )}
          {content}
        </div>
      </section>
    );
  }

  async function confirm() {
    if (isSaving || !updates.length) return;
    setIsSaving(true);
    setError("");
    try {
      await onApply(updates);
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Failed to apply assignments.");
      setIsSaving(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSaving) onClose();
      }}
    >
      <DialogContent
        className="flex max-h-[90dvh] w-[calc(100%-1rem)] max-w-6xl flex-col gap-0 overflow-hidden rounded-lg p-0"
        onEscapeKeyDown={(event) => {
          if (selected || isSaving) {
            event.preventDefault();
            if (!isSaving) setSelected(null);
          }
        }}
        onInteractOutside={(event) => {
          event.preventDefault();
          if (!isSaving) setSelected(null);
        }}
      >
        <DialogHeader className="border-b px-4 py-4 pr-12 sm:px-6 sm:pr-12">
          <DialogTitle className="flex items-center gap-2">
            <Shuffle aria-hidden="true" className="h-5 w-5 text-brand" />
            Smart Matching Preview
          </DialogTitle>
          <DialogDescription>
            Review the recommendations. Changes are saved only when you confirm.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 overflow-y-auto px-4 py-4 sm:px-6">
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["Initially unassigned", preview.totalUnassigned],
              ["Newly assigned", newlyAssigned],
              ["Teams with changes", updates.length],
              ["Original AI average", average],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md bg-muted px-3 py-2">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-lg font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="sticky -top-4 z-10 flex min-h-12 flex-wrap items-center justify-between gap-x-2 bg-background py-2 text-sm">
            <p role="status" className="min-w-0 break-all">
              {selected
                ? `Selected: ${memberName(selected.email)}. Choose a destination.`
                : "Select a member, then choose a destination."}
            </p>
            {selected && (
              <Button
                variant="ghost"
                size="sm"
                disabled={isSaving}
                onClick={() => setSelected(null)}
              >
                Clear selection
              </Button>
            )}
          </div>
          <p className="sr-only" aria-live="polite">
            {announcement}
          </p>

          <div
            className="grid items-start gap-3 md:grid-cols-2 lg:grid-cols-3"
            onClick={(event) => {
              if (!isSaving && event.target === event.currentTarget) setSelected(null);
            }}
          >
            {preview.teams.map((team) => {
              const { projectId: id } = team;
              const members = draft.teams[id];
              const suggestion = suggestions.get(id);
              const adjusted = !sameMatchingMembers(members, initial.teams[id]);
              return destinationCard(
                id,
                team.projectTitle,
                `${members.length + team.otherMemberCount} / ${team.capacity}`,
                <>
                  {suggestion && (
                    <div className="mt-2 text-xs text-muted-foreground">
                      <p className="font-medium">
                        {suggestion.aiMatchingScore !== null ? (
                          <span className="text-brand">
                            Original AI score: {suggestion.aiMatchingScore}/100
                          </span>
                        ) : (
                          "No AI score"
                        )}
                        {adjusted && " · Lineup adjusted"}
                      </p>
                      {suggestion.matchingReasoning && (
                        <p className="mt-1">{suggestion.matchingReasoning}</p>
                      )}
                    </div>
                  )}
                  <ul aria-label={`${team.projectTitle} members`} className="mt-2">
                    {members.map((email) =>
                      memberRow(
                        email,
                        id,
                        team.currentMembers.includes(email)
                          ? "Existing"
                          : suggestion?.proposedNewMembers.includes(email)
                            ? suggestion.aiMatchingScore !== null
                              ? "AI suggested"
                              : "Suggested"
                            : "Manually added"
                      )
                    )}
                    {team.otherMemberCount > 0 && (
                      <li className="px-2 py-1.5 text-xs text-muted-foreground">
                        {team.otherMemberCount} without an email (unchanged)
                      </li>
                    )}
                  </ul>
                  {!members.length && !team.otherMemberCount && (
                    <p className="mt-2 text-sm text-muted-foreground">No members</p>
                  )}
                </>
              );
            })}
            {destinationCard(
              null,
              "Unassigned",
              String(draft.unassigned.length),
              draft.unassigned.length ? (
                <ul aria-label="Unassigned members" className="mt-2">
                  {draft.unassigned.map((email) => memberRow(email, null))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">No unassigned members</p>
              )
            )}
          </div>
        </div>

        <div className="border-t px-4 py-3 sm:px-6">
          {hasRemovals && (
            <p className="mb-2 text-xs text-muted-foreground">
              Removing existing members from a team also unassigns their unfinished tasks in that
              team.
            </p>
          )}
          {error && (
            <p role="alert" className="mb-2 text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={isSaving} onClick={onClose}>
              Cancel
            </Button>
            <Button disabled={isSaving || !updates.length} onClick={confirm}>
              {isSaving && <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" />}
              {isSaving ? "Applying…" : "Confirm Assignment"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
