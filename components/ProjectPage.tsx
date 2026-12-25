"use client";

import { getTeam, getStages, getTeamTasks } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { useAuth, useUser } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";

import {
  Project,
  Stage,
  Task,
  teamCharterQuestions,
  TeamCompatibilityAnalysis,
} from "@/types/types";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  CircleCheck,
  PencilLine,
  Save,
  Trophy,
  Target,
  BarChart3,
  Loader2,
  Clock,
  NotepadText,
  Trash2,
  UsersIcon,
  EditIcon,
  Plus,
  MoreVertical,
  AlertTriangle,
  Info,
} from "lucide-react";
import { Reorder, useDragControls } from "framer-motion";
import { toast } from "sonner";
import GenerateTasksButton from "@/components/GenerateTasksButton";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertDialogTrigger } from "@radix-ui/react-alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@radix-ui/react-label";
import { getTeamAnalysis } from "@/lib/client-queries";
import { setTeamCharter, updateProjectTitle, updateStages } from "@/lib/client-actions";
import { HoverCard, HoverCardTrigger } from "@radix-ui/react-hover-card";
import { HoverCardContent } from "@/components/ui/hover-card";
import { ReorderIcon } from "@/components/ReorderIcon";
import { useDispatch } from "react-redux";
import { updateStatus } from "@/lib/store/features/stageStatus/stageStatusSlice";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useProfileAvatarMap } from "@/hooks/useProfileAvatarMap";
import { Badge } from "@/components/ui/badge";
import { ErrorInfo, showErrorToast } from "./ErrorDisplay";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import TeamScoreCard from "@/components/TeamScoreCard";
// import ProjOnboarding from "./ProjOnboarding"; // Commented out as not currently used
import AddProjectMemberDialog from "./AddProjectMemberDialog";
import TeamSizeSettings from "./TeamSizeSettings";
import ChangeRoleDialog from "./ChangeRoleDialog";
import RemoveMemberDialog from "./RemoveMemberDialog";
import ProUpgradeDialog from "./ProUpgradeDialog";
import AdminUserParticipation from "./AdminUserParticipation";
import PersonProfileButton from "./PersonProfileButton";

const ProjectPage = ({ id, projId }: { id: string; projId: string }) => {
  const { isSignedIn, isLoaded } = useAuth();
  const { user } = useUser();
  const [responses, setResponses] = useState<string[]>(
    new Array(teamCharterQuestions.length).fill("")
  );
  const [isOpen, setIsOpen] = useState(false);
  const [isTeamCharterOpen, setIsTeamCharterOpen] = useState(false);
  // const [isPlanningQuestionOpen, setIsPlanningQuestionOpen] = useState(false); // Removed as no longer needed
  const [isProUpgradeOpen, setIsProUpgradeOpen] = useState(false);
  const [charterSaveError, setCharterSaveError] = useState<ErrorInfo | null>(null);
  const [showCharterErrorDialog, setShowCharterErrorDialog] = useState(false);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isEditing, setIsEditing] = useState(false);
  const [reorderedStages, setReorderedStages] = useState<Stage[]>([]);
  const dragControl = useDragControls();
  const [isAdmin, setIsAdmin] = useState(false);

  // State for member management dialogs
  const [removeMemberDialogOpen, setRemoveMemberDialogOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<string | null>(null);

  const [projData, projLoading, projError] = useWorkspaceQuery(`team:${projId}`, () =>
    getTeam(projId)
  );
  const proj = projData as Project;
  const [projTitle, setProjTitle] = useState(proj?.title || "");

  // Define the 'newStageTitle' state
  const [newStageTitle, setNewStageTitle] = useState("");

  // check if user is team member (admin or regular member can create stages)
  useEffect(() => {
    if (user?.email && proj) {
      setIsAdmin(proj.groupRole === "admin");
    }
  }, [user, proj]);

  useEffect(() => {
    // Redirect to login if the user is not authenticated
    if (isLoaded && !isSignedIn) {
      router.replace("/"); // Redirect to the login page
    }
  }, [isLoaded, isSignedIn, router]);

  const [teamTasks] = useWorkspaceQuery<Task[]>(`tasks:${projId}`, () => getTeamTasks(projId));
  const [analysisResult, analysisLoading] = useWorkspaceQuery(
    proj?.hasTeamAnalysis ? `analysis:${projId}` : null,
    async () => {
      const result = await getTeamAnalysis(projId);
      if (!result.success) throw new Error(result.message);
      return result.data || null;
    }
  );
  const analysisData = useMemo(
    () =>
      analysisResult
        ? {
            analysis: analysisResult.analysis as TeamCompatibilityAnalysis,
            timestamp: new Date(analysisResult.timestamp),
          }
        : null,
    [analysisResult]
  );

  useEffect(() => {
    if (!isEditing) {
      setProjTitle(proj?.title || "");
    }
  }, [proj, isEditing]);

  const [stagesData, stagesLoading, stagesError] = useWorkspaceQuery(`stages:${projId}`, () =>
    getStages(projId)
  );
  const [teamCharterData, loading, error] = [projData, projLoading, projError];

  // 当teamCharterData加载完成后，设置responses的初始值
  useEffect(() => {
    if (teamCharterData && !loading && !error) {
      const savedResponses = teamCharterData?.teamCharterResponse || [];
      if (savedResponses.length > 0) {
        // 确保所有响应都是字符串，避免 undefined 值
        const cleanResponses = new Array(teamCharterQuestions.length)
          .fill("")
          .map((_, index) => savedResponses[index] || "");
        setResponses(cleanResponses);
      }
    }
  }, [teamCharterData, loading, error]);

  const stages: Stage[] = useMemo(() => {
    return [...(stagesData || [])].sort((a, b) => a.order - b.order) || [];
  }, [stagesData]);

  // Update reorderedStages when stages change
  useEffect(() => {
    if (!isEditing) {
      setReorderedStages(stages.map((stage) => ({ ...stage })));
    }
  }, [stages, isEditing]);

  // 0 = not started, 1 = in progress, 2 = completed
  const [stageStatus, setStageStatus] = useState<number[]>([]);
  const dispatch = useDispatch();
  useEffect(() => {
    const newStageStatus = new Array(stages.length).fill(0);
    stages.forEach((stage, i) => {
      newStageStatus[i] =
        i > 0 && newStageStatus[i - 1] !== 2 ? 0 : stage.tasksCompleted == stage.totalTasks ? 2 : 1;
    });
    dispatch(updateStatus(newStageStatus.map((status) => status === 0)));
    setStageStatus(newStageStatus);
  }, [stages, dispatch]);

  const projectMembers = useMemo(() => {
    if (!proj) return [];
    const allMembers = Array.from(new Set(proj.members || []));
    return allMembers.sort((a, b) => {
      const aIsAdmin = proj.groupAdmins?.includes(a) || false;
      const bIsAdmin = proj.groupAdmins?.includes(b) || false;
      if (aIsAdmin === bIsAdmin) return 0;
      return aIsAdmin ? -1 : 1;
    });
  }, [proj]);

  const {
    getUrl: memberAvatarUrl,
    getName: memberName,
    getInitial: memberInitial,
  } = useProfileAvatarMap(projectMembers);

  const memberTaskStatuses = useMemo(() => {
    const tasks = teamTasks || [];
    const currentEmail = user?.email?.toLowerCase() || "";
    const visibleMembers = isAdmin
      ? projectMembers
      : projectMembers.filter((email) => email.toLowerCase() === currentEmail);
    return visibleMembers.map((email) => {
      const assignedTasks = tasks.filter(
        (task) => (task.assignee || task.assigneeEmail || "").toLowerCase() === email.toLowerCase()
      );
      const completed = assignedTasks.filter(
        (task) => task.isCompleted || task.status === "completed"
      ).length;
      const inProgress = assignedTasks.filter((task) => {
        if (task.isCompleted || task.status === "completed") return false;
        return task.status === "in_progress" || (task.progress || 0) > 0;
      }).length;
      return {
        email,
        assigned: assignedTasks.length,
        notStarted: assignedTasks.length - completed - inProgress,
        inProgress,
        completed,
      };
    });
  }, [isAdmin, projectMembers, teamTasks, user?.email]);

  // Early return for loading and error states
  if (stagesLoading || projLoading) {
    return <Skeleton className="w-full h-96" />;
  }
  if (stagesError) {
    return <div>Error: {stagesError.message}</div>;
  }
  if (projError) {
    return <div>Error: {projError.message}</div>;
  }

  const handleTeamCharterSave = () => {
    setCharterSaveError(null);
    startTransition(async () => {
      try {
        if (!teamCharterData || loading || error) {
          const errorInfo: ErrorInfo = {
            type: "team_charter",
            message: "Unable to load team charter data. Please refresh the page and try again.",
            canRetry: true,
            onRetry: handleTeamCharterSave,
            onDismiss: () => setCharterSaveError(null),
          };
          setCharterSaveError(errorInfo);
          showErrorToast(errorInfo);
          return;
        }

        // Validate required responses (questions 1, 2, and 4 are required)
        const requiredQuestionIndices = [0, 1, 3]; // 0-indexed: questions 1, 2, and 4
        const missingRequiredResponses = requiredQuestionIndices.filter(
          (index) => !responses[index] || responses[index].trim().length === 0
        );

        if (missingRequiredResponses.length > 0) {
          const questionNumbers = missingRequiredResponses.map((index) => index + 1);
          const errorInfo: ErrorInfo = {
            type: "team_charter",
            message: `Please complete required questions ${questionNumbers.join(", ")} before saving.`,
            details: `Missing responses for required questions: ${questionNumbers.join(", ")}`,
            canRetry: false,
            onDismiss: () => setCharterSaveError(null),
          };
          setCharterSaveError(errorInfo);
          setShowCharterErrorDialog(true); // 显示错误弹窗
          showErrorToast(errorInfo);
          return;
        }

        // Filter out undefined values and replace with empty strings to keep the answers serializable
        const cleanResponses = responses.map((response) => response || "");
        const result = await setTeamCharter(projId, cleanResponses);

        if (result.success) {
          toast.success("Team Charter saved successfully!");
          setIsOpen(false);
          setCharterSaveError(null);
          setShowCharterErrorDialog(false); // 关闭错误弹窗
        } else {
          const errorInfo: ErrorInfo = {
            type: "team_charter",
            message: result.message || "Failed to save team charter",
            timestamp: new Date(),
            canRetry: true,
            onRetry: handleTeamCharterSave,
            onDismiss: () => setCharterSaveError(null),
          };
          setCharterSaveError(errorInfo);
          setShowCharterErrorDialog(true); // 显示错误弹窗
          showErrorToast(errorInfo);
        }
      } catch (e) {
        console.error("Team charter save error:", e);

        let errorMessage = "Failed to save Team Charter";
        let errorDetails = String(e);

        if (e instanceof Error) {
          errorMessage = e.message;
          errorDetails = e.stack || e.message;
        }

        if (errorMessage.includes("Unauthorized")) {
          errorMessage =
            "You don't have permission to save this team charter. Please contact an admin.";
        } else if (errorMessage.includes("network")) {
          errorMessage = "Network error. Please check your connection and try again.";
        }

        const errorInfo: ErrorInfo = {
          type: "team_charter",
          message: errorMessage,
          details: errorDetails,
          timestamp: new Date(),
          canRetry: true,
          onRetry: handleTeamCharterSave,
          onDismiss: () => setCharterSaveError(null),
        };

        setCharterSaveError(errorInfo);
        setShowCharterErrorDialog(true); // 显示错误弹窗
        showErrorToast(errorInfo);
      }
    });
  };

  const handleEditSave = async () => {
    try {
      const stageUpdates: Stage[] = [];
      reorderedStages.forEach((stage, _index) => {
        const originalStage = stages.find((s) => s.id === stage.id);
        // id = -1 for adding a new stage
        // push change for new stages
        if (!originalStage) {
          stageUpdates.push({ ...stage, order: _index });
        } else if (
          stage.order !== _index ||
          (originalStage && stage.title !== originalStage.title)
        ) {
          // only commit changes on order change and renaming
          stageUpdates.push({
            ...stage,
            order: _index,
            title: stage.title,
          });
        }
      });
      const stagesToDelete = stages.filter(
        (stage) => !reorderedStages.some((reorderedStage) => reorderedStage.id === stage.id)
      );
      const stagesToDeleteIds = stagesToDelete.map((stage) => stage.id);
      const updated = await updateStages(projId, stageUpdates, stagesToDeleteIds);
      if (!updated.success) throw new Error(updated.message);

      if (proj && projTitle !== proj.title) {
        const renamed = await updateProjectTitle(projId, projTitle);
        if (!renamed.success) throw new Error(renamed.message);
      }
      toast.success("Roadmap & Stages updated successfully!");
      setIsEditing(false);
    } catch (error) {
      console.error("Error updating Roadmap & Stages:", error);
      toast.error("Failed to update Roadmap & Stages");
    }
  };

  // 参与团队分析的人 = members + adminsAsUsers（不含未参与的管理员）
  const analysisParticipants = proj?.analysisMembers || proj?.members || [];

  return (
    <div className="flex flex-col w-full h-full bg-background">
      {/* Header Section - similar to organization page background image style */}
      <div className="relative">
        <div className="h-64 flex items-center justify-center border-b border-border bg-muted">
          {/* Header card */}
          <div className="rounded-lg border border-border bg-card p-6 m-6 w-full max-w-8xl">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              {/* project information section */}
              <div className="flex-1 space-y-4">
                <div className="flex items-center justify-between mb-3">
                  <h1 className="font-app-display text-3xl md:text-4xl text-foreground">
                    {isEditing ? (
                      <input
                        type="text"
                        value={projTitle}
                        onChange={(e) => setProjTitle(e.target.value)}
                        className="bg-transparent border-b-2 border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand"
                        style={{
                          width: `${Math.max(projTitle.length, 10)}ch`,
                        }}
                      />
                    ) : (
                      projTitle
                    )}
                  </h1>
                  <div className="flex items-center gap-3">
                    <Link href={`/org/${id}/proj/${projId}/leaderboard`}>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-foreground hover:bg-accent transition-colors"
                      >
                        <Trophy className="h-4 w-4 mr-1" />
                        Leaderboard
                      </Button>
                    </Link>
                    <Button
                      variant={isEditing ? "secondary" : "ghost"}
                      size="sm"
                      className={
                        isEditing
                          ? "bg-primary text-primary-foreground hover:bg-primary/90"
                          : "text-foreground hover:bg-accent transition-colors"
                      }
                      disabled={isPending}
                      onClick={() => {
                        if (isEditing) {
                          startTransition(handleEditSave);
                        } else {
                          setIsEditing(true);
                        }
                      }}
                    >
                      {isEditing ? "Save" : "Edit"}
                      {isEditing ? (
                        <Save className="ml-1 h-4 w-4" />
                      ) : (
                        <PencilLine className="ml-1 h-4 w-4" />
                      )}
                    </Button>
                    {isEditing && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-foreground hover:bg-accent transition-colors"
                        onClick={() => {
                          setIsEditing(false);
                          setReorderedStages(
                            stages.map((stage) => ({
                              ...stage,
                            }))
                          );
                        }}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xl md:text-2xl font-semibold text-foreground">
                    Team Overview
                  </h2>
                  {stages && stages.length > 0 && (
                    <div className="bg-muted rounded-lg px-4 py-3 inline-flex items-center gap-4">
                      <div className="flex items-center gap-3">
                        <span className="text-foreground text-sm font-medium">Progress:</span>
                        <div className="bg-muted-foreground/20 rounded-full h-2 w-48 overflow-hidden">
                          <div
                            className="h-full bg-brand rounded-full transition-all duration-500"
                            style={{
                              width: `${(stages.reduce((acc, stage) => acc + stage.tasksCompleted, 0) / stages.reduce((acc, stage) => acc + stage.totalTasks, 0)) * 100}%`,
                            }}
                          />
                        </div>
                        <span className="font-semibold tabular-nums text-foreground text-lg min-w-[3rem]">
                          {Math.round(
                            (stages.reduce((acc, stage) => acc + stage.tasksCompleted, 0) /
                              stages.reduce((acc, stage) => acc + stage.totalTasks, 0)) *
                              100
                          )}
                          %
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content Section with Tabs */}
      <div className="flex-1 p-6">
        <Tabs defaultValue="roadmap" className="w-full">
          <TabsList className="mb-6 grid min-h-10 w-full grid-cols-2 rounded-lg bg-muted p-1 text-muted-foreground">
            <TabsTrigger
              value="roadmap"
              className="flex w-full items-center justify-center gap-2 rounded-md data-[state=active]:bg-background data-[state=active]:text-foreground"
            >
              <Target className="h-4 w-4" />
              Team Roadmap
            </TabsTrigger>
            <TabsTrigger
              value="team-analytics"
              className="flex w-full items-center justify-center gap-2 rounded-md data-[state=active]:bg-background data-[state=active]:text-foreground"
            >
              <BarChart3 className="h-4 w-4" />
              Team Information
            </TabsTrigger>
          </TabsList>

          <TabsContent value="roadmap" className="space-y-4">
            <div className="space-y-6">
              {stages.length === 0 ? (
                <div className="bg-card rounded-lg border p-8 text-center space-y-6">
                  <div className="text-muted-foreground">
                    <h3 className="text-lg font-medium mb-2">No stages yet</h3>
                    <p className="text-muted-foreground">
                      Try generating stages and tasks to start your team.
                    </p>
                  </div>

                  <div className="flex justify-center gap-4">
                    <GenerateTasksButton
                      orgId={id}
                      projId={projId}
                      teamCharterResponses={teamCharterData?.teamCharterResponse || []}
                    />
                    <AlertDialog open={isTeamCharterOpen} onOpenChange={setIsTeamCharterOpen}>
                      <AlertDialogTrigger asChild>
                        <Button onClick={() => setIsProUpgradeOpen(true)} variant="outline">
                          <EditIcon className="mr-2 h-4 w-4" /> Team Charter
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="w-full max-w-4xl">
                        <AlertDialogHeader>
                          <AlertDialogTitle>Team Charter</AlertDialogTitle>
                          <AlertDialogDescription>
                            Fill out this charter to kick off your team! 🚀
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <div className="overflow-y-auto max-h-96">
                          <form className="space-y-8 p-2">
                            {/* Group questions by section */}
                            <div className="space-y-6">
                              {/* Project Basic Information */}
                              <div className="space-y-4">
                                {teamCharterQuestions.map((question, index) => {
                                  const isRequired = [0, 1, 2].includes(index);
                                  return (
                                    <div key={index} className="space-y-2">
                                      <Label
                                        htmlFor={`question-${index}`}
                                        className="text-sm font-medium text-foreground"
                                      >
                                        {question}
                                        {isRequired && <span className="text-red-500 ml-1">*</span>}
                                      </Label>
                                      <Textarea
                                        id={`question-${index}`}
                                        name={`question-${index}`}
                                        value={responses[index] || ""}
                                        onChange={(e) => {
                                          const newResponses = [...responses];
                                          newResponses[index] = e.target.value;
                                          setResponses(newResponses);
                                        }}
                                        placeholder="Enter your response here..."
                                        className="min-h-[100px]"
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </form>
                        </div>
                        <AlertDialogFooter>
                          <Button onClick={() => setIsTeamCharterOpen(false)} variant="outline">
                            Cancel
                          </Button>
                          <Button onClick={handleTeamCharterSave} disabled={isPending}>
                            {isPending ? (
                              <>
                                <Loader2 className="animate-spin mr-2 h-4 w-4" /> Loading
                              </>
                            ) : (
                              "Save"
                            )}
                          </Button>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>

                  {/* Team Charter Error Dialog */}
                  <AlertDialog
                    open={showCharterErrorDialog}
                    onOpenChange={setShowCharterErrorDialog}
                  >
                    <AlertDialogContent className="w-full max-w-2xl">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                          <AlertTriangle className="h-5 w-5 text-red-500" />
                          Team Charter Save Failed
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          Unable to save your team charter responses
                        </AlertDialogDescription>
                      </AlertDialogHeader>

                      <div className="space-y-4">
                        <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4">
                          <div className="flex items-start gap-3">
                            <AlertTriangle className="h-5 w-5 text-red-500 mt-0.5" />
                            <div className="flex-1">
                              <h4 className="font-medium text-red-800 dark:text-red-300 mb-2">
                                Error Details:
                              </h4>
                              <p className="text-sm text-red-700 dark:text-red-300">
                                {charterSaveError?.message ||
                                  "Please complete all required questions before saving."}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-lg border border-brand/20 bg-brand/5 p-4">
                          <div className="flex items-start gap-3">
                            <Info className="h-5 w-5 text-brand mt-0.5" />
                            <div className="flex-1">
                              <h4 className="font-medium text-brand mb-2">Required Questions:</h4>
                              <ul className="text-sm text-foreground space-y-1">
                                <li>
                                  • Question 1: What is the main mission/vision of the project?
                                </li>
                                <li>• Question 2: List key project milestones</li>
                                <li>• Question 3: Expected project duration (in weeks)</li>
                              </ul>
                              <p className="text-sm text-muted-foreground mt-2">
                                Questions 4 is optional.
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      <AlertDialogFooter>
                        <Button onClick={() => setShowCharterErrorDialog(false)} variant="outline">
                          Close
                        </Button>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              ) : (
                <div className="space-y-6">
                  {isEditing ? (
                    <div className="bg-card rounded-lg border p-6">
                      <h3 className="text-lg font-semibold mb-4 text-foreground">Edit Stages</h3>
                      <Reorder.Group
                        axis="y"
                        values={reorderedStages}
                        onReorder={setReorderedStages}
                        className="w-full space-y-3"
                      >
                        {reorderedStages
                          .filter((stage) => stage.id !== "-2")
                          .map((stage, index) => (
                            <Reorder.Item
                              key={stage.id}
                              value={stage}
                              className="w-full touch-none"
                            >
                              <div className="w-full flex items-center gap-4">
                                <ReorderIcon dragControls={dragControl} />
                                <div
                                  className={`w-full block flex-1 p-4 bg-muted/50 rounded-lg border border-transparent hover:bg-muted transition-colors duration-300 cursor-grab`}
                                >
                                  <div className="flex w-full justify-between items-center">
                                    <span className="w-full text-lg font-semibold">
                                      {isEditing ? (
                                        <div className="flex flex-row items-center">
                                          <span>{index + 1}. </span>
                                          <input
                                            type="text"
                                            value={stage.title}
                                            onChange={(e) => {
                                              const newStages = [...reorderedStages];
                                              newStages[index].title = e.target.value;
                                              setReorderedStages(newStages);
                                            }}
                                            className="w-full focus:outline-none ml-2 underline"
                                          />
                                        </div>
                                      ) : (
                                        stage.title
                                      )}
                                    </span>
                                    <span className="flex items-center text-sm text-muted-foreground">
                                      {stageStatus[index] === 0 && (
                                        <HoverCard>
                                          <HoverCardTrigger>
                                            <Clock className="mr-4 text-muted-foreground" />
                                          </HoverCardTrigger>
                                          <HoverCardContent className="p-2 bg-popover text-popover-foreground border border-border rounded-md">
                                            <p className="text-sm">
                                              This stage has not started yet. Click to view details.
                                            </p>
                                          </HoverCardContent>
                                        </HoverCard>
                                      )}
                                      {stageStatus[index] === 1 && (
                                        <HoverCard>
                                          <HoverCardTrigger>
                                            <NotepadText className="mr-4 text-yellow-500" />
                                          </HoverCardTrigger>
                                          <HoverCardContent className="p-2 bg-popover text-popover-foreground border border-border rounded-md">
                                            <p className="text-sm">
                                              This stage is in progress. Keep going!
                                            </p>
                                          </HoverCardContent>
                                        </HoverCard>
                                      )}
                                      {stageStatus[index] === 2 && (
                                        <HoverCard>
                                          <HoverCardTrigger>
                                            <CircleCheck className="mr-4 text-green-500" />
                                          </HoverCardTrigger>
                                          <HoverCardContent className="p-2 bg-popover text-popover-foreground border border-border rounded-md">
                                            <p className="text-sm">
                                              This stage is completed. Great job!
                                            </p>
                                          </HoverCardContent>
                                        </HoverCard>
                                      )}
                                      {`${stage.tasksCompleted} / ${stage.totalTasks} tasks completed`}
                                    </span>
                                    <AlertDialog>
                                      <AlertDialogTrigger asChild>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-9 w-9 rounded-full border border-border/70 bg-card/90 text-red-500 hover:bg-destructive/10 hover:text-red-400"
                                        >
                                          <Trash2 />
                                        </Button>
                                      </AlertDialogTrigger>
                                      <AlertDialogContent>
                                        <AlertDialogHeader>
                                          <AlertDialogTitle>Confirm Deletion</AlertDialogTitle>
                                          <AlertDialogDescription>
                                            Are you sure you want to delete this stage? All
                                            information under this stage will be deleted forever!
                                          </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                          <Button
                                            variant="secondary"
                                            onClick={() => setIsOpen(false)}
                                          >
                                            Cancel
                                          </Button>
                                          <Button
                                            variant="destructive"
                                            onClick={() => {
                                              const newStages = reorderedStages.filter(
                                                (_, i) => i !== index
                                              );
                                              setReorderedStages(newStages);
                                              setIsOpen(false);
                                            }}
                                          >
                                            Delete
                                          </Button>
                                        </AlertDialogFooter>
                                      </AlertDialogContent>
                                    </AlertDialog>
                                  </div>
                                </div>
                              </div>
                            </Reorder.Item>
                          ))}
                      </Reorder.Group>
                      <div className="mt-4 flex w-full items-center gap-4">
                        <ReorderIcon dragControls={dragControl} />
                        <button
                          type="button"
                          aria-label="Add Stage"
                          className="workspace-focus flex min-h-16 w-full flex-1 items-center justify-center rounded-2xl border border-dashed border-border bg-transparent text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted/50 hover:text-foreground"
                          onClick={() => {
                            const newStage: Stage = {
                              id: "-1",
                              title: "New Stage",
                              order: reorderedStages.length,
                              tasksCompleted: 0,
                              totalTasks: 0,
                            };
                            setReorderedStages([...reorderedStages, newStage]);
                          }}
                        >
                          <Plus className="h-8 w-8" aria-hidden />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-card rounded-lg border p-6 space-y-4">
                      <h3 className="text-lg font-semibold mb-4 text-foreground">Team Stages</h3>
                      {stages.map((stage, index) => (
                        <HoverCard key={stage.id}>
                          <HoverCardTrigger asChild>
                            <Link
                              href={`/org/${id}/proj/${projId}/stage/${stage.id}`}
                              className={`block rounded-lg border p-4 transition-colors duration-300 ${stageStatus[index] === 1 ? "border-green-300/40 bg-green-500/12 hover:border-green-300/60" : "border-transparent bg-muted/50"}`}
                            >
                              <div className="flex w-full justify-between items-center">
                                <span className="text-lg font-semibold">
                                  {index + 1}. {stage.title}
                                </span>
                                <span className="flex items-center text-sm text-muted-foreground">
                                  {stageStatus[index] === 0 && (
                                    <Clock className="mr-4 text-muted-foreground" />
                                  )}
                                  {stageStatus[index] === 1 && (
                                    <NotepadText className="mr-4 text-yellow-500" />
                                  )}
                                  {stageStatus[index] === 2 && (
                                    <CircleCheck className="mr-4 text-green-500" />
                                  )}
                                  {`${stage.tasksCompleted} / ${stage.totalTasks} tasks completed`}
                                </span>
                              </div>
                            </Link>
                          </HoverCardTrigger>
                        </HoverCard>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {/* Add Stage Alert Dialog */}
              {(!isEditing || stages.length === 0) && (
                <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
                  <AlertDialogTrigger asChild>
                    <button
                      type="button"
                      aria-label="Add Stage"
                      className="workspace-focus flex min-h-16 w-full items-center justify-center rounded-2xl border border-dashed border-border bg-transparent text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted/50 hover:text-foreground"
                    >
                      <Plus className="h-8 w-8" aria-hidden />
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="w-full max-w-md">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Add New Stage</AlertDialogTitle>
                      <AlertDialogDescription className="sr-only">
                        Add New Stage
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="p-4">
                      <Label htmlFor="stage-title" className="text-sm font-medium text-foreground">
                        Stage Title
                      </Label>
                      <input
                        id="stage-title"
                        type="text"
                        value={newStageTitle}
                        onChange={(e) => setNewStageTitle(e.target.value)}
                        placeholder="Enter stage title"
                        className="w-full border border-border rounded-md p-2"
                      />
                    </div>
                    <AlertDialogFooter>
                      <Button onClick={() => setIsOpen(false)} variant="outline">
                        Cancel
                      </Button>
                      <Button
                        onClick={async () => {
                          try {
                            await updateStages(
                              projId,
                              [
                                {
                                  id: "-1",
                                  title: newStageTitle,
                                  order: reorderedStages.length,
                                  tasksCompleted: 0,
                                  totalTasks: 0,
                                },
                              ],
                              []
                            );
                            toast.success("Stage added successfully!");
                          } catch (error) {
                            console.error("Error adding stage:", error);
                            toast.error("Failed to add stage.");
                          } finally {
                            setIsOpen(false);
                          }
                        }}
                      >
                        Create Stage
                      </Button>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </TabsContent>

          <TabsContent value="team-analytics" className="space-y-6">
            {isAdmin && <AdminUserParticipation />}

            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="h-full">
                <CardHeader className="pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <UsersIcon className="h-5 w-5 text-brand" />
                      Team Members
                      <span className="text-sm font-normal text-muted-foreground">
                        {projectMembers.length}
                      </span>
                    </CardTitle>
                    {isAdmin && (
                      <div className="flex flex-wrap items-center gap-2">
                        <TeamSizeSettings
                          projId={projId}
                          teamSize={typeof proj?.teamSize === "number" ? proj.teamSize : 3}
                          memberCount={projectMembers.length}
                          canEdit={isAdmin}
                        />
                        <AddProjectMemberDialog
                          projId={projId}
                          onMemberAdded={() => {
                            window.location.reload();
                          }}
                        />
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {projectMembers && projectMembers.length > 0 ? (
                    <div className="grid gap-2">
                      {projectMembers.map((member: string, index: number) => {
                        const isMemberAdmin = proj?.groupAdmins?.includes(member) || false;
                        return (
                          <div
                            key={index}
                            className="flex items-center gap-3 rounded-lg bg-muted/50 px-3 py-2.5"
                          >
                            <PersonProfileButton email={member} className="min-w-0 flex-1 gap-3">
                              <Avatar className="h-9 w-9">
                                <AvatarImage
                                  src={memberAvatarUrl(member) || undefined}
                                  alt=""
                                  className="object-cover"
                                />
                                <AvatarFallback className="bg-accent text-accent-foreground font-medium">
                                  {memberInitial(member)}
                                </AvatarFallback>
                              </Avatar>
                              <p className="truncate text-sm font-medium text-foreground">
                                {memberName(member)}
                              </p>
                            </PersonProfileButton>
                            {isMemberAdmin && (
                              <Badge className="bg-brand/10 text-brand hover:bg-brand/10">
                                Admin
                              </Badge>
                            )}
                            {isAdmin && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0 hover:bg-accent"
                                  >
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem asChild>
                                    <ChangeRoleDialog
                                      projId={projId}
                                      memberEmail={member}
                                      currentRole={isMemberAdmin ? "admin" : "member"}
                                      onRoleChanged={() => {
                                        window.location.reload();
                                      }}
                                      trigger={
                                        <div className="flex w-full cursor-pointer items-center rounded-sm px-2 py-1.5 text-sm hover:bg-muted">
                                          <EditIcon className="mr-2 h-4 w-4" />
                                          Change Group Role
                                        </div>
                                      }
                                    />
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    className="text-red-600 focus:text-red-600"
                                    onClick={() => {
                                      setMemberToRemove(member);
                                      setRemoveMemberDialogOpen(true);
                                    }}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Remove Member
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-8 text-center text-muted-foreground">
                      <UsersIcon className="mx-auto mb-3 h-10 w-10 text-muted-foreground/60" />
                      <p className="font-medium text-foreground">No team members assigned</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="h-full">
                <CardHeader className="pb-4">
                  <CardTitle className="font-app-display text-xl">Team Status</CardTitle>
                </CardHeader>
                <CardContent>
                  {memberTaskStatuses.length > 0 ? (
                    <div className="space-y-3">
                      {isAdmin && (
                        <div className="hidden grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,0.7fr))] gap-3 border-b border-border px-1 pb-3 text-xs text-muted-foreground md:grid">
                          <span>Member</span>
                          <span className="text-right">Assigned</span>
                          <span className="text-right">Not started</span>
                          <span className="text-right">In progress</span>
                          <span className="text-right">Done</span>
                        </div>
                      )}
                      {memberTaskStatuses.map((status) => (
                        <div
                          key={status.email}
                          className={`border-b border-border py-3 last:border-b-0 ${
                            isAdmin
                              ? "md:grid md:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,0.7fr))] md:items-center md:gap-3"
                              : ""
                          }`}
                        >
                          {isAdmin && (
                            <PersonProfileButton email={status.email} className="min-w-0 gap-3">
                              <Avatar className="h-9 w-9">
                                <AvatarImage
                                  src={memberAvatarUrl(status.email) || undefined}
                                  alt=""
                                  className="object-cover"
                                />
                                <AvatarFallback className="bg-muted text-xs font-medium text-foreground">
                                  {memberInitial(status.email)}
                                </AvatarFallback>
                              </Avatar>
                              <p className="truncate text-sm font-medium text-foreground">
                                {memberName(status.email)}
                              </p>
                            </PersonProfileButton>
                          )}
                          <div
                            className={`grid grid-cols-4 gap-2 text-center ${
                              isAdmin ? "mt-2 md:mt-0 md:contents" : ""
                            }`}
                          >
                            <div>
                              <div
                                className={`font-app-display text-lg tabular-nums text-foreground ${
                                  isAdmin ? "md:text-right" : ""
                                }`}
                              >
                                {status.assigned}
                              </div>
                              <div
                                className={`text-[11px] text-muted-foreground ${
                                  isAdmin ? "md:hidden" : ""
                                }`}
                              >
                                Assigned
                              </div>
                            </div>
                            <div>
                              <div
                                className={`font-app-display text-lg tabular-nums text-muted-foreground ${
                                  isAdmin ? "md:text-right" : ""
                                }`}
                              >
                                {status.notStarted}
                              </div>
                              <div
                                className={`text-[11px] text-muted-foreground ${
                                  isAdmin ? "md:hidden" : ""
                                }`}
                              >
                                Not started
                              </div>
                            </div>
                            <div>
                              <div
                                className={`font-app-display text-lg tabular-nums text-yellow-700 dark:text-yellow-400 ${
                                  isAdmin ? "md:text-right" : ""
                                }`}
                              >
                                {status.inProgress}
                              </div>
                              <div
                                className={`text-[11px] text-muted-foreground ${
                                  isAdmin ? "md:hidden" : ""
                                }`}
                              >
                                In progress
                              </div>
                            </div>
                            <div>
                              <div
                                className={`font-app-display text-lg tabular-nums text-green-700 dark:text-green-400 ${
                                  isAdmin ? "md:text-right" : ""
                                }`}
                              >
                                {status.completed}
                              </div>
                              <div
                                className={`text-[11px] text-muted-foreground ${
                                  isAdmin ? "md:hidden" : ""
                                }`}
                              >
                                Done
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-8 text-center text-muted-foreground">
                      <p className="font-medium text-foreground">
                        {isAdmin ? "No member status yet" : "No tasks assigned to you yet"}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Team Score Analysis Section */}
            <Card>
              {analysisLoading ? (
                <div className="space-y-4">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-32 w-full" />
                  <Skeleton className="h-32 w-full" />
                </div>
              ) : (
                <TeamScoreCard
                  orgId={id}
                  members={analysisParticipants}
                  projectFilter={projId}
                  initialAnalysis={analysisData?.analysis || null}
                  lastAnalysisTime={analysisData?.timestamp || null}
                />
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Remove Member Dialog */}
      <RemoveMemberDialog
        isOpen={removeMemberDialogOpen}
        onOpenChange={setRemoveMemberDialogOpen}
        projId={projId}
        memberEmail={memberToRemove || ""}
        onMemberRemoved={() => {
          // Refresh the page to show updated member list
          window.location.reload();
        }}
      />

      {/* Pro Upgrade Dialog */}
      <ProUpgradeDialog
        open={isProUpgradeOpen}
        onOpenChange={setIsProUpgradeOpen}
        onUpgrade={() => {
          // TODO: Implement upgrade logic
          // console.log("User wants to upgrade to Pro");
          setIsProUpgradeOpen(false);
          setIsTeamCharterOpen(true);
        }}
        onCancel={() => {
          setIsProUpgradeOpen(false);
          setIsTeamCharterOpen(false);
        }}
      />
    </div>
  );
};

export default ProjectPage;
