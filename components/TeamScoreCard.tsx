"use client";
import { useState, useTransition, useEffect, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Loader2, TrendingUp, AlertCircle, CheckCircle, BarChart3, Users } from "lucide-react";
import { analyzeAndSaveTeam } from "@/actions/ai";
import { invalidateWorkspace } from "@/hooks/useWorkspaceQuery";
import { TeamCompatibilityAnalysis, TeamScoreCardProps } from "@/types/types";
import { toast } from "sonner";
import LoadingOverlay from "./LoadingOverlay";
import { useProfileAvatarMap } from "@/hooks/useProfileAvatarMap";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import PersonProfileButton from "@/components/PersonProfileButton";

const TeamScoreCard = ({
  members,
  projectFilter,
  initialAnalysis,
  lastAnalysisTime,
}: TeamScoreCardProps) => {
  const [analysis, setAnalysis] = useState<TeamCompatibilityAnalysis | null>(initialAnalysis);
  const [isPending, startTransition] = useTransition();
  const [analysisTime, setAnalysisTime] = useState<Date | null>(lastAnalysisTime);
  const analysisEmails = useMemo(
    () => [...members, ...(analysis?.member_analyses || []).map((member) => member.member_email)],
    [analysis?.member_analyses, members]
  );
  const {
    getUrl: memberAvatarUrl,
    getName: memberName,
    getInitial: memberInitial,
  } = useProfileAvatarMap(analysisEmails);

  // 当 props 更新时同步状态
  useEffect(() => {
    setAnalysis(initialAnalysis);
    setAnalysisTime(lastAnalysisTime);
  }, [initialAnalysis, lastAnalysisTime]);

  const handleAnalyzeTeam = async () => {
    if (!projectFilter) {
      toast.error("Team ID is required for analysis");
      return;
    }
    startTransition(async () => {
      try {
        const result = await analyzeAndSaveTeam(projectFilter);
        if (!result.success || !result.data) throw new Error(result.message || "Analysis failed");
        setAnalysis(result.data);
        setAnalysisTime(result.timestamp ? new Date(result.timestamp) : new Date());
        invalidateWorkspace();
        toast.success("Team analysis completed and saved!");
      } catch (error) {
        console.error("Analysis failed:", error);
        toast.error(error instanceof Error ? error.message : "Analysis failed. Please try again.", {
          duration: 8000,
        });
      }
    });
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return "text-green-700 dark:text-green-400";
    if (score >= 80) return "text-brand";
    if (score >= 70) return "text-yellow-700 dark:text-yellow-400";
    if (score >= 60) return "text-orange-700 dark:text-orange-400";
    return "text-red-700 dark:text-red-400";
  };

  const getScoreDescription = (score: number) => {
    if (score >= 90) return "Excellent";
    if (score >= 80) return "Good";
    if (score >= 70) return "Average";
    if (score >= 60) return "Needs Improvement";
    return "Major Adjustments Needed";
  };

  const toSafeNumber = (value: unknown, fallback: number = 0): number => {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && !Number.isNaN(Number(value))) {
      const n = Number(value);
      return Number.isFinite(n) ? n : fallback;
    }
    return fallback;
  };

  const getCurveFactor = (
    score: number,
    options?: {
      minScore?: number;
      maxScore?: number;
      minFactor?: number; // 高分对应的较小系数
      maxFactor?: number; // 低分对应的较大系数
    }
  ): number => {
    const minScore = options?.minScore ?? 70;
    const maxScore = options?.maxScore ?? 90;
    const maxFactor = options?.maxFactor ?? 1.18;
    const minFactor = options?.minFactor ?? 1.05;

    if (!Number.isFinite(score)) return maxFactor;
    if (score <= minScore) return maxFactor;
    if (score >= maxScore) return minFactor;

    const t = (score - minScore) / (maxScore - minScore);
    return maxFactor - t * (maxFactor - minFactor);
  };

  const curveScore = (value: number): number => {
    const factor = getCurveFactor(value);
    const curved = value * factor;
    const clamped = Math.max(0, Math.min(100, curved));
    return Math.round(clamped);
  };

  return (
    <>
      <LoadingOverlay
        isVisible={isPending}
        message="Analyzing Team Compatibility..."
        description="Evaluating team dynamics and collaboration potential, please wait..."
      />
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-brand" />
              {projectFilter ? "Team Compatibility Analysis" : "Team Compatibility Analysis"}
            </CardTitle>
            <CardDescription>
              <div className="text-sm text-amber-600 font-medium">
                All team members must complete both app onboarding and project onboarding surveys
                before analysis can proceed.
              </div>
              {analysisTime && (
                <div className="mt-2 text-sm text-muted-foreground">
                  Last analysis: {analysisTime.toLocaleString()}
                </div>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!analysis ? (
              <div className="text-center py-8">
                <Button onClick={handleAnalyzeTeam} disabled={isPending} size="lg">
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    "Start Team Analysis"
                  )}
                </Button>
                <p className="text-sm text-muted-foreground mt-2">
                  Current team member count: {members.length}
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex justify-end">
                  <Button
                    onClick={handleAnalyzeTeam}
                    disabled={isPending}
                    variant="outline"
                    size="sm"
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Refreshing...
                      </>
                    ) : (
                      "Refresh Analysis"
                    )}
                  </Button>
                </div>

                {/* Score Breakdown Visualization */}
                {analysis.score_breakdown && (
                  <div className="mx-auto max-w-5xl rounded-xl border border-border bg-muted/50 p-6">
                    <div className="text-center mb-6">
                      {/* Calculate overall score from score_breakdown */}
                      {(() => {
                        const breakdown = analysis.score_breakdown;
                        const toNum = (v: unknown): number => {
                          if (typeof v === "number" && Number.isFinite(v)) return v;
                          if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v)))
                            return Number(v);
                          return 0;
                        };
                        const rawScore =
                          0.35 * toNum(breakdown.technical_alignment) +
                          0.15 * toNum(breakdown.schedule_compatibility) +
                          0.2 * toNum(breakdown.interest_alignment) +
                          0.15 * toNum(breakdown.communication_alignment) +
                          0.15 * toNum(breakdown.work_style_compatibility);
                        const baseOverall = Math.round(Math.max(0, Math.min(100, rawScore)));
                        const overallScore = curveScore(
                          Number.isFinite(baseOverall) ? baseOverall : 0
                        );
                        return (
                          <>
                            <div
                              className={`text-5xl font-bold ${getScoreColor(overallScore)} mb-2`}
                            >
                              {overallScore}
                            </div>
                            <div className="text-lg text-muted-foreground mb-2">
                              Overall Compatibility
                            </div>
                            <div className="text-sm font-medium text-muted-foreground">
                              {getScoreDescription(overallScore)}
                            </div>
                            <Progress
                              value={overallScore}
                              className="w-full max-w-sm mx-auto mt-3"
                            />
                          </>
                        );
                      })()}
                    </div>

                    {/* Score Breakdown Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                      <div className="text-center">
                        <div className="text-2xl font-semibold text-brand">
                          {curveScore(toSafeNumber(analysis.score_breakdown.technical_alignment))}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Technical</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-semibold text-foreground">
                          {curveScore(toSafeNumber(analysis.score_breakdown.interest_alignment))}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Interest</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-semibold text-green-700 dark:text-green-400">
                          {curveScore(
                            toSafeNumber(analysis.score_breakdown.communication_alignment)
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Communication</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-semibold text-orange-700 dark:text-orange-400">
                          {curveScore(
                            toSafeNumber(analysis.score_breakdown.work_style_compatibility)
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Work Style</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-semibold text-foreground">
                          {curveScore(
                            toSafeNumber(analysis.score_breakdown.schedule_compatibility)
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Schedule</div>
                      </div>
                    </div>

                    {/* Calculation Comment */}
                    {analysis.score_breakdown.calculation_comment && (
                      <div className="mx-auto mt-4 max-w-3xl rounded-lg border border-border bg-muted/40 p-4">
                        <p className="text-sm leading-relaxed text-foreground/90">
                          {analysis.score_breakdown.calculation_comment}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Team Analysis Summary */}
                {analysis.team_analysis && (
                  <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-lg border border-green-500/25 bg-green-500/10 p-4">
                      <div className="mb-3 flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                        <h4 className="font-semibold text-green-800 dark:text-green-300">
                          Strengths
                        </h4>
                      </div>
                      <div className="space-y-2">
                        {analysis.team_analysis.team_strengths
                          ?.slice(0, 3)
                          .map((strength, index) => (
                            <div
                              key={index}
                              className="rounded-md border border-green-500/20 bg-green-500/10 px-3 py-2 text-sm leading-snug text-green-900 dark:text-green-100"
                            >
                              {strength}
                            </div>
                          )) || (
                          <div className="text-sm italic text-muted-foreground">
                            No strengths identified
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-orange-500/25 bg-orange-500/10 p-4">
                      <div className="mb-3 flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                        <h4 className="font-semibold text-orange-800 dark:text-orange-300">Gaps</h4>
                      </div>
                      <div className="space-y-2">
                        {analysis.team_analysis.potential_gaps?.slice(0, 3).map((gap, index) => (
                          <div
                            key={index}
                            className="rounded-md border border-orange-500/20 bg-orange-500/10 px-3 py-2 text-sm leading-snug text-orange-900 dark:text-orange-100"
                          >
                            {gap}
                          </div>
                        )) || (
                          <div className="text-sm italic text-muted-foreground">
                            No gaps identified
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-brand/25 bg-brand/10 p-4">
                      <div className="mb-3 flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-brand" />
                        <h4 className="font-semibold text-brand">Collaboration</h4>
                      </div>
                      <div className="rounded-md border border-brand/20 bg-brand/10 px-3 py-2 text-sm leading-relaxed text-foreground">
                        {analysis.team_analysis.collaboration_potential ||
                          "Collaboration potential not assessed"}
                      </div>
                    </div>
                  </div>
                )}

                {/* Recommendations */}
                {analysis.team_analysis && (
                  <div className="mx-auto max-w-5xl rounded-lg border border-border bg-card p-4">
                    <h4 className="mb-3 font-semibold text-brand">Key Recommendations</h4>
                    <div className="space-y-2">
                      {analysis.team_analysis.recommendations?.slice(0, 3).map((rec, index) => (
                        <div key={index} className="flex items-start gap-2">
                          <span className="mt-1 text-brand">•</span>
                          <span className="text-sm text-foreground">{rec}</span>
                        </div>
                      )) || (
                        <div className="text-sm italic text-muted-foreground">
                          No recommendations available
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Member Analysis */}
                {analysis.member_analyses && analysis.member_analyses.length > 0 && (
                  <div className="space-y-4">
                    <h4 className="flex items-center gap-2 font-semibold text-foreground">
                      <Users className="h-4 w-4" />
                      Member Analysis
                    </h4>
                    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 md:grid-cols-2">
                      {analysis.member_analyses.map((member) => (
                        <div key={member.member_email} className="rounded-lg bg-muted/50 p-4">
                          <div className="mb-3 flex items-center justify-between">
                            <PersonProfileButton email={member.member_email} className="gap-3">
                              <Avatar className="h-10 w-10">
                                <AvatarImage
                                  src={memberAvatarUrl(member.member_email) || undefined}
                                  alt=""
                                  className="object-cover"
                                />
                                <AvatarFallback>
                                  {memberInitial(member.member_email)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <h5 className="font-medium text-foreground">
                                  {memberName(member.member_email)}
                                </h5>
                                <Badge variant="outline" className="mt-1 text-xs">
                                  {member.role_suggestion}
                                </Badge>
                              </div>
                            </PersonProfileButton>
                            <div className="text-right">
                              {(() => {
                                const memberScore = curveScore(
                                  toSafeNumber(member.compatibility_score)
                                );
                                return (
                                  <div
                                    className={`text-lg font-bold ${getScoreColor(memberScore)}`}
                                  >
                                    {memberScore}
                                  </div>
                                );
                              })()}
                              <div className="text-xs text-muted-foreground">Compatibility</div>
                            </div>
                          </div>

                          <div className="space-y-3">
                            <div>
                              <div className="mb-1 text-xs font-medium text-muted-foreground">
                                Strengths
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {member.strengths?.slice(0, 2).map((strength, i) => (
                                  <Badge
                                    key={i}
                                    variant="secondary"
                                    className="border border-green-500/25 bg-green-500/15 text-xs text-green-900 dark:text-green-100"
                                  >
                                    {strength}
                                  </Badge>
                                )) || (
                                  <div className="text-xs italic text-muted-foreground">
                                    No strengths listed
                                  </div>
                                )}
                              </div>
                            </div>

                            <div>
                              <div className="mb-1 text-xs font-medium text-muted-foreground">
                                Skills
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {member.skills?.slice(0, 3).map((skill, i) => (
                                  <Badge
                                    key={i}
                                    variant="outline"
                                    className="border-brand/35 text-xs text-brand"
                                  >
                                    {skill}
                                  </Badge>
                                )) || (
                                  <div className="text-xs italic text-muted-foreground">
                                    No skills listed
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
};

export default TeamScoreCard;
