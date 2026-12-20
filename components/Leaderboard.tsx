"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserScore } from "@/types/types";
import { useProfileAvatarMap } from "@/hooks/useProfileAvatarMap";
import PersonProfileButton from "@/components/PersonProfileButton";
import { cn } from "@/lib/utils";

interface LeaderboardProps {
  userScores: UserScore[];
  currentUserEmail?: string;
}

type DisplayLimit = 3 | 5 | 10 | "all";

const PODIUM_ORDER = [2, 1, 3] as const;

const PODIUM_HEIGHT: Record<1 | 2 | 3, string> = {
  1: "h-[7.25rem]",
  2: "h-[5.25rem]",
  3: "h-16",
};

const PODIUM_AVATAR: Record<1 | 2 | 3, string> = {
  1: "h-[4.5rem] w-[4.5rem]",
  2: "h-14 w-14",
  3: "h-12 w-12",
};

const Leaderboard: React.FC<LeaderboardProps> = ({ userScores, currentUserEmail }) => {
  const [sortedScores, setSortedScores] = useState<UserScore[]>([]);
  const [displayLimit, setDisplayLimit] = useState<DisplayLimit>(10);
  const leaderboardEmails = useMemo(() => userScores.map((user) => user.email), [userScores]);
  const {
    getUrl: memberAvatarUrl,
    getName: memberName,
    getInitial: memberInitial,
  } = useProfileAvatarMap(leaderboardEmails);

  useEffect(() => {
    const sorted = [...userScores].sort((a, b) => b.totalPoints - a.totalPoints);
    setSortedScores(sorted);
  }, [userScores]);

  const getAvailableDisplayOptions = useCallback((): DisplayLimit[] => {
    const totalMembers = sortedScores.length;
    const options: DisplayLimit[] = [];

    if (totalMembers >= 3) options.push(3);
    if (totalMembers >= 5) options.push(5);
    if (totalMembers >= 10) options.push(10);
    options.push("all");

    return options;
  }, [sortedScores.length]);

  useEffect(() => {
    const availableOptions = getAvailableDisplayOptions();
    if (!availableOptions.includes(displayLimit)) {
      setDisplayLimit(availableOptions[availableOptions.length - 1]);
    }
  }, [sortedScores.length, displayLimit, getAvailableDisplayOptions]);

  const isCurrentUser = (email: string) => {
    return currentUserEmail && (email === currentUserEmail || email.includes(currentUserEmail));
  };

  const currentUserRank = currentUserEmail
    ? sortedScores.findIndex((user) => isCurrentUser(user.email)) + 1
    : 0;

  const getTopUsers = () => {
    if (displayLimit === "all") {
      return sortedScores;
    }
    return sortedScores.slice(0, displayLimit);
  };

  const getCurrentUserIfNotInTop = () => {
    if (displayLimit === "all") {
      return null;
    }

    if (currentUserEmail && currentUserRank > displayLimit) {
      return sortedScores.find((user) => isCurrentUser(user.email)) || null;
    }

    return null;
  };

  const topUsers = getTopUsers();
  const currentUserOutOfTop = getCurrentUserIfNotInTop();
  const podiumUsers = sortedScores.slice(0, 3);
  const rankedRest = topUsers.slice(3);

  const renderAvatar = (email: string, className: string, fallbackClassName?: string) => (
    <PersonProfileButton email={email}>
      <Avatar className={className}>
        <AvatarImage src={memberAvatarUrl(email) || undefined} alt="" className="object-cover" />
        <AvatarFallback className={cn("bg-muted font-medium text-foreground", fallbackClassName)}>
          {memberInitial(email)}
        </AvatarFallback>
      </Avatar>
    </PersonProfileButton>
  );

  return (
    <div className="space-y-6">
      <Tabs defaultValue="rankings" className="w-full">
        <TabsList className="grid h-11 w-full grid-cols-2 bg-muted p-1">
          <TabsTrigger value="rankings" className="h-9">
            Rankings
          </TabsTrigger>
          <TabsTrigger value="detailed" className="h-9">
            Detailed Stats
          </TabsTrigger>
        </TabsList>

        <TabsContent value="rankings" className="space-y-4">
          {podiumUsers.length > 0 && (
            <Card>
              <CardHeader className="pb-0">
                <CardTitle className="font-app-display text-xl">Rankings</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="mx-auto flex max-w-lg items-end justify-center gap-2 sm:gap-4">
                  {PODIUM_ORDER.map((place) => {
                    const user = podiumUsers[place - 1];
                    if (!user) {
                      return <div key={place} className="w-[31%]" />;
                    }

                    const isCurrentUserCard = isCurrentUser(user.email);

                    return (
                      <div key={user.userId} className="flex w-[31%] flex-col items-center">
                        <div className="mb-3">
                          {renderAvatar(
                            user.email,
                            PODIUM_AVATAR[place],
                            place === 1 ? "text-xl" : "text-sm"
                          )}
                        </div>
                        <PersonProfileButton email={user.email} className="mt-1 max-w-full px-1">
                          <span
                            className={cn(
                              "block max-w-full truncate text-center text-sm font-medium",
                              isCurrentUserCard ? "text-brand" : "text-foreground"
                            )}
                          >
                            {memberName(user.email)}
                            {isCurrentUserCard ? " (You)" : ""}
                          </span>
                        </PersonProfileButton>
                        <p className="mt-1 font-app-display text-xl tabular-nums tracking-tight text-foreground">
                          {user.totalPoints}
                        </p>
                        <div
                          className={cn(
                            "mt-3 flex w-full items-start justify-center rounded-t-2xl pt-3",
                            PODIUM_HEIGHT[place],
                            place === 1
                              ? "bg-brand text-brand-foreground"
                              : "bg-muted text-foreground"
                          )}
                        >
                          <span className="font-app-display text-2xl tabular-nums tracking-tight">
                            {place}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {rankedRest.length > 0 && (
            <Card>
              <CardContent className="pt-2">
                <div className="divide-y divide-border">
                  {rankedRest.map((user) => {
                    const rank = sortedScores.findIndex((u) => u.userId === user.userId) + 1;
                    const isCurrentUserCard = isCurrentUser(user.email);

                    return (
                      <div
                        key={user.userId}
                        className={cn(
                          "flex items-center gap-3 py-3.5 sm:gap-4",
                          isCurrentUserCard && "-mx-2 rounded-lg bg-accent px-2"
                        )}
                      >
                        <span className="w-6 shrink-0 text-center text-sm tabular-nums text-muted-foreground">
                          {rank}
                        </span>
                        {renderAvatar(user.email, "h-10 w-10", "text-sm")}
                        <div className="min-w-0 flex-1">
                          <PersonProfileButton email={user.email}>
                            <span
                              className={cn(
                                "block truncate font-medium",
                                isCurrentUserCard ? "text-brand" : "text-foreground"
                              )}
                            >
                              {memberName(user.email)}
                              {isCurrentUserCard ? " (You)" : ""}
                            </span>
                          </PersonProfileButton>
                          <p className="truncate text-sm text-muted-foreground">
                            {user.tasksCompleted} completed
                            {user.streak > 0 ? ` · ${user.streak} day streak` : ""}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-app-display text-lg tabular-nums tracking-tight text-foreground">
                            {user.totalPoints}
                          </p>
                          <p className="text-xs text-muted-foreground">points</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {currentUserOutOfTop && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">
                  Your rank
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    #{currentUserRank} of {sortedScores.length}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3 rounded-lg bg-accent px-3 py-3 sm:gap-4">
                  <span className="w-6 shrink-0 text-center text-sm tabular-nums text-muted-foreground">
                    {currentUserRank}
                  </span>
                  {renderAvatar(currentUserOutOfTop.email, "h-10 w-10", "text-sm")}
                  <div className="min-w-0 flex-1">
                    <PersonProfileButton email={currentUserOutOfTop.email}>
                      <span className="block truncate font-medium text-brand">
                        {memberName(currentUserOutOfTop.email)} (You)
                      </span>
                    </PersonProfileButton>
                    <p className="truncate text-sm text-muted-foreground">
                      {currentUserOutOfTop.tasksCompleted} completed ·{" "}
                      {currentUserOutOfTop.tasksAssigned} assigned
                    </p>
                  </div>
                  <p className="shrink-0 font-app-display text-lg tabular-nums tracking-tight text-foreground">
                    {currentUserOutOfTop.totalPoints}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {userScores.length === 0 && (
            <Card>
              <CardContent className="py-10 text-center">
                <h3 className="text-lg font-semibold text-foreground">No team members found</h3>
                <p className="mt-2 text-muted-foreground">
                  Add members to your team to see the leaderboard.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="detailed" className="space-y-4">
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="font-app-display text-xl">Detailed statistics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="hidden grid-cols-[2rem_minmax(12rem,2.1fr)_repeat(5,minmax(4.25rem,0.7fr))] gap-3 border-b border-border pb-3 text-xs text-muted-foreground lg:grid">
                <span />
                <span>Member</span>
                <span className="text-right">Points</span>
                <span className="text-right">Completed</span>
                <span className="text-right">Assigned</span>
                <span className="text-right">Avg time</span>
                <span className="text-right">Streak</span>
              </div>
              <div>
                {sortedScores.map((user, index) => {
                  const isCurrentUserRow = isCurrentUser(user.email);
                  const rank = index + 1;
                  const stats = [
                    { label: "Points", value: String(user.totalPoints), emphasize: true },
                    { label: "Completed", value: String(user.tasksCompleted) },
                    { label: "Assigned", value: String(user.tasksAssigned) },
                    {
                      label: "Avg time",
                      value: `${user.averageCompletionTime.toFixed(1)}h`,
                    },
                    { label: "Streak", value: user.streak > 0 ? String(user.streak) : "—" },
                  ];

                  return (
                    <div
                      key={user.userId}
                      className={cn(
                        "border-b border-border py-4 last:border-b-0 lg:grid lg:grid-cols-[2rem_minmax(12rem,2.1fr)_repeat(5,minmax(4.25rem,0.7fr))] lg:items-center lg:gap-3",
                        isCurrentUserRow && "-mx-3 rounded-lg border-transparent bg-accent/80 px-3"
                      )}
                    >
                      <div className="flex items-center gap-3 lg:contents">
                        <span className="hidden w-8 text-sm tabular-nums text-muted-foreground lg:block">
                          {rank}
                        </span>
                        <PersonProfileButton
                          email={user.email}
                          className="min-w-0 gap-3 lg:col-start-2"
                        >
                          <Avatar className="h-9 w-9">
                            <AvatarImage
                              src={memberAvatarUrl(user.email) || undefined}
                              alt=""
                              className="object-cover"
                            />
                            <AvatarFallback className="bg-muted text-xs font-medium text-foreground">
                              {memberInitial(user.email)}
                            </AvatarFallback>
                          </Avatar>
                          <span
                            className={cn(
                              "truncate font-medium",
                              isCurrentUserRow ? "text-brand" : "text-foreground"
                            )}
                          >
                            {memberName(user.email)}
                            {isCurrentUserRow ? " (You)" : ""}
                          </span>
                        </PersonProfileButton>
                      </div>
                      <div className="mt-3 grid grid-cols-5 gap-2 lg:contents">
                        {stats.map((stat) => (
                          <div key={stat.label} className="text-center lg:text-right">
                            <p
                              className={cn(
                                "tabular-nums text-foreground",
                                stat.emphasize && "font-app-display text-base tracking-tight"
                              )}
                            >
                              {stat.value}
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground lg:hidden">
                              {stat.label}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Leaderboard;
