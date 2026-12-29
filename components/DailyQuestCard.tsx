"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Flame } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import toast from "react-hot-toast";
import { useDailyQuest } from "@/hooks/useDailyQuest";
import { useUser } from "@/lib/auth-client";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { getMyProfile } from "@/lib/client-queries";
import PlayfulIcon from "./PlayfulIcon";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Input } from "./ui/input";
import { Progress } from "./ui/progress";
import { useWorkspacePreferences } from "@/components/providers/WorkspacePreferencesProvider";
import { useAnimations } from "./providers/AnimationContext";
import type { DailyQuest } from "@/lib/daily-quest";
import { cn } from "@/lib/utils";

function QuestChest({ open, animate }: { open: boolean; animate: boolean }) {
  const duration = animate ? 0.38 : 0;
  return (
    <svg
      viewBox="0 0 128 124"
      aria-hidden="true"
      className="h-full max-h-32 w-full overflow-visible"
    >
      <ellipse cx="64" cy="110" rx="42" ry="6" fill="#B77935" opacity=".16" />
      <motion.g
        initial={false}
        animate={{ opacity: open ? 1 : 0, scale: open ? 1 : 0.65, y: open ? 0 : 12 }}
        transition={{ duration, ease: "easeOut" }}
        style={{ originX: 0.5, originY: 0.9 }}
      >
        <path d="m33 22 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" fill="#F4B83F" />
        <path d="m92 10 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="#FFD96B" />
        <path d="m62 25 2.5 6.5L71 34l-6.5 2.5L62 43l-2.5-6.5L53 34l6.5-2.5Z" fill="#F8C955" />
        <path
          d="M113 42v7m-3.5-3.5h7M15 50v5m-2.5-2.5h5"
          stroke="#E8A83C"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </motion.g>
      {/* The opening and the front of the chest stay in place while the hinged lid lifts. */}
      <path
        d="M24 63Q24 56 32 56h64q8 0 8 7v34a10 10 0 0 1-10 10H34a10 10 0 0 1-10-10Z"
        fill="#B96F32"
      />
      <path d="M24 66h80v8H24Z" fill="#78451F" />
      <rect x="29" y="57" width="70" height="14" rx="5" fill="#76401C" />
      <path d="M32 76h64v20a6 6 0 0 1-6 6H38a6 6 0 0 1-6-6Z" fill="#D38F48" />
      <path d="M39 69v35m50-35v35" stroke="#F8C75D" strokeWidth="8" strokeLinecap="round" />
      <path d="M29 75h70" stroke="#E8AD51" strokeWidth="4" strokeLinecap="round" />
      <motion.g
        initial={false}
        animate={{ rotate: open ? -24 : 0, y: open ? -6 : 0 }}
        transition={{ duration, ease: [0.24, 0.75, 0.32, 1.15] }}
        style={{ originX: 0.12, originY: 0.95 }}
      >
        <path d="M24 55c0-16 10-25 25-25h30c15 0 25 9 25 25v12H24Z" fill="#F3AC38" />
        <path d="M28 53c0-10 8-19 21-19h30c12 0 20 9 21 19Z" fill="#FFD56B" />
        <path d="M39 34v32m50-32v32" stroke="#FFE49A" strokeWidth="8" strokeLinecap="round" />
        <path d="M25 63h78" stroke="#D48A2F" strokeWidth="6" strokeLinecap="round" />
      </motion.g>
      <rect x="54" y="65" width="20" height="25" rx="5" fill="#FFE59B" />
      <path d="M62 76a3 3 0 1 1 4 0v6h-4Z" fill="#98602B" />
    </svg>
  );
}

const teamRatingOptions = [
  "Strongly disagree",
  "Disagree",
  "Neither agree nor disagree",
  "Agree",
  "Strongly agree",
];

function QuestForm({
  quest,
  onComplete,
  onSkip,
  onClose,
}: {
  quest: DailyQuest;
  onComplete: (good: string[], bad: string[], teamRating: number) => Promise<void>;
  onSkip: () => Promise<void>;
  onClose: () => void;
}) {
  const [good, setGood] = useState(quest.completed ? quest.goodThings : ["", "", ""]);
  const [reflection, setReflection] = useState(quest.completed ? quest.badThings : ["", "", ""]);
  const [teamRating, setTeamRating] = useState(quest.teamRating);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const completedPage = page === 3;
  const section =
    page === 0
      ? {
          title: "3 things that went well",
          emoji: "😊",
          description: "Celebrate the progress you made today, big or small.",
          values: good,
          set: setGood,
        }
      : {
          title: "3 things worth reflecting on",
          emoji: "🤔",
          description:
            "Think about what you learned, what surprised you, or what you might try differently next time.",
          values: reflection,
          set: setReflection,
        };
  const canAdvance =
    quest.completed ||
    (page === 2 ? teamRating !== null : section.values.every((value) => value.trim()));

  async function advance() {
    if (busy || !canAdvance) return;
    if (page < 2 || quest.completed) {
      setPage(page + 1);
      return;
    }
    if (teamRating === null) return;
    setBusy(true);
    try {
      await onComplete(good, reflection, teamRating);
      setPage(3);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save your quest");
    } finally {
      setBusy(false);
    }
  }

  async function skip() {
    if (busy) return;
    if (quest.completed || quest.dismissed) {
      onClose();
      return;
    }
    setBusy(true);
    try {
      await onSkip();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to skip");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-xl max-h-[90dvh] overflow-y-auto rounded-2xl p-6">
        <DialogHeader>
          <PlayfulIcon name="chest" className="size-14 mb-2" />
          <DialogTitle className="font-app-display text-2xl">
            {completedPage
              ? "Complete Quest!"
              : quest.completed
                ? "Your completed quest"
                : "Your daily quest"}
          </DialogTitle>
          <DialogDescription>
            {completedPage
              ? "You've taken time to reflect on your day."
              : "Take a moment to reflect on your day. Your answers are private to you."}
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3">
          <Progress
            value={((completedPage ? 3 : page + 1) / 3) * 100}
            className="h-2 flex-1"
            aria-label="Quest progress"
          />
          <span className="text-sm text-muted-foreground tabular-nums">
            {completedPage ? 3 : page + 1}/3
          </span>
        </div>
        {completedPage ? (
          <div className="space-y-5">
            <div className="flex flex-col items-center gap-3 py-8 text-center" role="status">
              <CheckCircle2
                className="size-12 text-green-600 dark:text-green-400"
                aria-hidden="true"
              />
              <p className="text-lg font-medium">10 reward points earned!</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="ghost" onClick={() => setPage(0)}>
                Review answers
              </Button>
              <Button type="button" onClick={onClose}>
                Exit
              </Button>
            </div>
          </div>
        ) : (
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              void advance();
            }}
          >
            {page < 2 ? (
              <fieldset key={page} disabled={quest.completed || busy} className="space-y-3">
                <legend className="flex items-center gap-2 text-lg font-medium">
                  <span className="text-2xl" aria-hidden="true">
                    {section.emoji}
                  </span>
                  {section.title}
                </legend>
                <p className="text-sm text-muted-foreground">{section.description}</p>
                {section.values.map((value, index) => (
                  <label key={index} className="flex items-center gap-3">
                    <span className="w-4 shrink-0 text-center text-sm text-muted-foreground">
                      {index + 1}
                    </span>
                    <Input
                      aria-label={section.title + ", item " + (index + 1)}
                      required
                      maxLength={1000}
                      value={value}
                      onChange={(event) =>
                        section.set(
                          section.values.map((entry, i) =>
                            i === index ? event.target.value : entry
                          )
                        )
                      }
                      placeholder="Write a few words…"
                    />
                  </label>
                ))}
              </fieldset>
            ) : (
              <fieldset disabled={quest.completed || busy} className="space-y-3">
                <legend className="text-lg font-medium">Daily team question</legend>
                <p className="font-medium">{quest.teamQuestion}</p>
                {quest.completed && teamRating === null ? (
                  <p className="text-sm text-muted-foreground">
                    No team response was recorded for this quest.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {teamRatingOptions.map((label, index) => (
                      <label
                        key={label}
                        className={
                          "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm " +
                          (teamRating === index + 1
                            ? "border-brand bg-brand/10 text-brand"
                            : "border-border hover:bg-muted")
                        }
                      >
                        <input
                          type="radio"
                          name="team-rating"
                          value={index + 1}
                          checked={teamRating === index + 1}
                          onChange={() => setTeamRating(index + 1)}
                          required
                          className="size-4 accent-primary"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void skip()}
                >
                  Skip
                </Button>
                <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onClose}>
                  Exit
                </Button>
              </div>
              <div className="flex items-center gap-2">
                {page > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => setPage(page - 1)}
                  >
                    Back
                  </Button>
                )}
                <Button type="submit" disabled={busy || !canAdvance}>
                  {busy ? "Saving…" : page === 2 ? "Complete Quest!" : "Next"}
                </Button>
              </div>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function DailyQuestCard({
  autoPrompt = false,
  className,
}: {
  autoPrompt?: boolean;
  className?: string;
}) {
  const { preferences } = useWorkspacePreferences();
  if (!preferences.showDailyQuest) return null;
  return (
    <DailyQuestContent
      autoPrompt={autoPrompt && preferences.dailyQuestReminder}
      className={className}
    />
  );
}

function DailyQuestContent({ autoPrompt, className }: { autoPrompt: boolean; className?: string }) {
  const { quest, loading, error, skip, complete } = useDailyQuest();
  const { user } = useUser();
  const [profile] = useWorkspaceQuery(
    autoPrompt && user?.email ? `self:${user.email}` : null,
    getMyProfile
  );
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [promptedDay, setPromptedDay] = useState<string | null>(null);
  const [openingDay, setOpeningDay] = useState<string | null>(null);
  const { animationsEnabled } = useAnimations();
  const reducedMotion = useReducedMotion();
  const animate = animationsEnabled && !reducedMotion;
  useEffect(() => {
    if (!openingDay) return;
    if (openingDay !== quest?.day) {
      setOpeningDay(null);
      return;
    }
    const timer = window.setTimeout(
      () => {
        setOpenDay(openingDay);
        setOpeningDay(null);
      },
      animate ? 420 : 0
    );
    return () => window.clearTimeout(timer);
  }, [openingDay, quest?.day, animate]);
  useEffect(() => {
    if (
      autoPrompt &&
      profile?.onboardingSurveyResponse &&
      quest &&
      !quest.dismissed &&
      !quest.completed &&
      promptedDay !== quest.day
    ) {
      setPromptedDay(quest.day);
      setOpenDay(quest.day);
    }
  }, [autoPrompt, profile, quest, promptedDay]);
  const streak = quest?.streak ?? 0;
  return (
    <section
      id="daily-quest"
      aria-label="Daily Quest"
      className={cn(
        "grid w-full grid-cols-[minmax(0,1fr)_minmax(5.5rem,0.85fr)] items-stretch gap-3 rounded-xl border border-border bg-card p-4",
        className
      )}
    >
      <div className="flex min-w-0 flex-col items-start justify-between gap-3 py-1">
        <div>
          <h2 className="font-app-display text-lg text-foreground">Daily Quest</h2>
          <p className="mt-1 text-sm leading-snug text-muted-foreground">
            3 wins, 3 reflections
            <br />1 team question
          </p>
          <p className="mt-1 text-xs font-medium text-brand">
            {quest?.completed ? "10 points earned" : "+10 reward points"}
          </p>
        </div>
        <div
          aria-label={`${streak} day streak`}
          title={`${streak} day streak`}
          className={`flex items-center gap-1 text-lg font-semibold tabular-nums ${streak > 0 ? "text-orange-500 dark:text-orange-400" : "text-muted-foreground"}`}
        >
          <Flame
            aria-hidden="true"
            className={`size-6 ${streak > 0 ? "fill-orange-400 stroke-orange-500 dark:stroke-orange-400" : "fill-muted stroke-muted-foreground"}`}
          />
          {loading || error ? "–" : streak}
        </div>
        {error && <span className="text-xs text-destructive">Quest unavailable</span>}
      </div>
      <button
        type="button"
        className="relative flex min-h-28 w-full items-center justify-center rounded-xl bg-amber-50 p-1 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60 dark:bg-amber-950/30 dark:hover:bg-amber-950/50"
        disabled={loading || !quest || Boolean(error)}
        aria-busy={openingDay !== null}
        onClick={() => {
          if (!quest || openingDay !== null) return;
          if (!animate || quest.completed) setOpenDay(quest.day);
          else setOpeningDay(quest.day);
        }}
        aria-label={
          quest?.completed ? "Daily Quest completed, view answers" : "Open Daily Quest chest"
        }
      >
        <QuestChest
          open={Boolean(quest?.completed || openingDay || (quest && openDay === quest.day))}
          animate={animate}
        />
        {quest?.completed && (
          <span className="absolute bottom-2 right-2 rounded-full bg-card p-0.5 text-green-600 dark:text-green-400">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
        )}
      </button>
      {quest && openDay === quest.day && (
        <QuestForm
          key={quest.day}
          quest={quest}
          onComplete={complete}
          onSkip={skip}
          onClose={() => setOpenDay(null)}
        />
      )}
    </section>
  );
}
