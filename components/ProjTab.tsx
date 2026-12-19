"use client";
import { getGroupTeams, getGroup } from "@/lib/client-queries";
import { invalidateWorkspace, useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { useState, useTransition } from "react";
import { Button } from "./ui/button";
import { previewSmartAssignment, applyGroupAssignments } from "@/lib/client-actions";
import { toast } from "sonner";
import ProjectCard from "./ProjectCard";
import { Folder, Briefcase, Loader2, Shuffle } from "lucide-react";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Separator } from "./ui/separator";
import ErrorDisplay, { ErrorInfo, showErrorToast } from "./ErrorDisplay";
import AddNewTeamDialog from "./AddNewTeamDialog";
import LoadingOverlay from "./LoadingOverlay";
import SmartMatchingDragDrop from "./SmartMatchingDragDrop";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";

// type MatchingOutput = {
//     groupSize: number;
//     groups: string[][];
// };

const ProjTab = ({
  orgId,
  userRole,
  userId,
}: {
  userId: string;
  userRole: string;
  orgId: string;
}) => {
  const [isPending, startTransition] = useTransition();

  // const [output, setOutput] = useState("");
  // const [parsedOutput, setParsedOutput] = useState<MatchingOutput | null>(null);
  const [defaultTeamSize] = useState(3); // Default team size for smart matching

  // Smart Matching Preview Dialog State
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);
  const [previewData, setPreviewData] = useState<{
    success: boolean;
    message: string;
    preview: Array<{
      projectId: string;
      projectTitle: string;
      currentMembers: string[];
      spotsAvailable: number;
      proposedNewMembers: string[];
      aiMatchingScore: number | null;
      matchingReasoning: string;
    }>;
    totalUnassigned?: number;
    totalProjectsNeedingMembers?: number;
    totalAssigned?: number;
    remainingUnassigned?: number;
  } | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  // Member Transfer State (integrated with Smart Matching)
  const [transferLoading] = useState(false);

  // Preview state for temporary changes (not saved until confirm)
  const [previewChanges, setPreviewChanges] = useState<{
    [projectId: string]: {
      addedMembers: string[];
      removedMembers: string[];
      addedAdmins: string[];
      removedAdmins: string[];
    };
  }>({});

  // Error handling state
  const [smartMatchingError, setSmartMatchingError] = useState<ErrorInfo | null>(null);

  const [allProjects] = useWorkspaceQuery(`teams:${orgId}`, () => getGroupTeams(orgId));
  const [orgData] = useWorkspaceQuery(`group:${orgId}`, () => getGroup(orgId));

  // 移除旧的用户项目获取逻辑，现在直接使用组织的项目数据

  // useEffect(() => {
  //     if (output) {
  //         try {
  //             const parsed: MatchingOutput = JSON.parse(output);
  //             setParsedOutput(parsed);
  //         } catch (error) {
  //             console.error("Error parsing output:", error);
  //         }
  //     }
  // }, [output]);

  // const handleAccept = () => {
  //     if (!parsedOutput) return;

  //     startTransition(async () => {
  //         try {
  //             const result = await updateProjects(orgId, parsedOutput.groups);
  //             if (result?.success) {
  //                 toast.success("Teams updated successfully!");
  //                 setOutput("");
  //                 setParsedOutput(null);
  //                 invalidateWorkspace();
  //             } else {
  //                 toast.error(result?.message || "Failed to update projects");
  //             }
  //         } catch (error) {
  //             console.error("Failed to update projects:", error);
  //             toast.error("Failed to update teams");
  //         }
  //     });
  // };

  const handleProjectCreated = () => {
    invalidateWorkspace();
  };

  const handleSmartMatching = async () => {
    // console.log("Current userRole:", userRole); // Debug info
    if (userRole !== "admin") {
      showErrorToast({
        type: "smart_matching",
        message: "Only administrators can use smart matching functionality",
        canRetry: false,
      });
      return;
    }

    setIsPreviewLoading(true);
    setSmartMatchingError(null);

    try {
      // console.log("🔍 Getting smart assignment preview with defaultTeamSize:", defaultTeamSize);
      const result = await previewSmartAssignment(orgId, defaultTeamSize);
      // console.log("📊 Preview result:", result);

      if (result.success) {
        setPreviewData(result);
        setIsPreviewDialogOpen(true);
        setSmartMatchingError(null);
      } else {
        const errorInfo: ErrorInfo = {
          type: "smart_matching",
          message: result.message || "Failed to generate assignment preview",
          details: (result as { debug?: unknown }).debug
            ? JSON.stringify((result as { debug?: unknown }).debug, null, 2)
            : undefined,
          timestamp: new Date(),
          canRetry: true,
          onRetry: handleSmartMatching,
          onDismiss: () => setSmartMatchingError(null),
        };
        setSmartMatchingError(errorInfo);
        showErrorToast(errorInfo);
      }
    } catch (error) {
      console.error("Error getting assignment preview:", error);
      const errorInfo: ErrorInfo = {
        type: "smart_matching",
        message:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred during smart matching",
        details: error instanceof Error ? error.stack : String(error),
        timestamp: new Date(),
        canRetry: true,
        onRetry: handleSmartMatching,
        onDismiss: () => setSmartMatchingError(null),
      };
      setSmartMatchingError(errorInfo);
      showErrorToast(errorInfo);
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleConfirmAssignment = async () => {
    startTransition(async () => {
      try {
        // 汇总所有项目的最终成员/管理员（包含预览变更与未拖动的 AI 建议）
        const addedEverywhere = new Set<string>();
        Object.values(previewChanges).forEach((c) => {
          c.addedMembers.forEach((e) => addedEverywhere.add(e));
          c.addedAdmins.forEach((e) => addedEverywhere.add(e));
        });

        const updates = displayProjects.map((project) => {
          const aiPreview = previewData?.preview?.find((p) => p.projectId === project.projId);
          const proposedNewMembers = aiPreview?.proposedNewMembers || [];
          const projectChanges = previewChanges[project.projId] || {
            addedMembers: [],
            removedMembers: [],
            addedAdmins: [],
            removedAdmins: [],
          };

          // 当前成员/管理员
          const baseMembers = (project.members || []).filter(
            (m) => !projectChanges.removedMembers.includes(m)
          );
          const baseAdmins = (project.admins || []).filter(
            (a) => !projectChanges.removedAdmins.includes(a)
          );

          // 叠加新增
          let members = [...baseMembers, ...projectChanges.addedMembers];
          const admins: string[] = [...baseAdmins, ...projectChanges.addedAdmins];

          // 将仍未拖动的 AI 建议加入成员（排除已被手动添加到任意项目的人）
          const remainingProposed = proposedNewMembers.filter(
            (email: string) => !addedEverywhere.has(email)
          );
          members = [...members, ...remainingProposed];

          // 去重与互斥（管理员从成员里移除）
          const uniqueAdmins = Array.from(new Set(admins));
          const uniqueMembers = Array.from(new Set(members)).filter(
            (m) => !uniqueAdmins.includes(m)
          );

          return {
            projectId: project.projId,
            members: uniqueMembers,
            admins: uniqueAdmins,
          };
        });

        const result = await applyGroupAssignments(orgId, updates);
        if (!result?.success) {
          throw new Error(result?.message || "Apply group assignments failed");
        }

        toast.success("All changes applied successfully!");
        setIsPreviewDialogOpen(false);
        setPreviewData(null);
        setPreviewChanges({});
        invalidateWorkspace();
      } catch (error) {
        console.error("Error applying changes:", error);
        showErrorToast({
          type: "smart_matching",
          message: "Failed to apply some changes",
          details: error instanceof Error ? error.message : String(error),
          timestamp: new Date(),
          canRetry: true,
        });
      }
    });
  };

  // Preview-only member transfer (for Smart Matching Preview dialog)
  const handlePreviewMemberTransfer = (
    memberEmail: string,
    fromProjectId: string,
    toProjectId: string
  ) => {
    // Get current effective members for both projects (including preview changes)
    const getEffectiveMembers = (projectId: string) => {
      const project = displayProjects.find((p) => p.projId === projectId);
      const changes = previewChanges[projectId] || {
        addedMembers: [],
        removedMembers: [],
        addedAdmins: [],
        removedAdmins: [],
      };

      const currentMembers = project?.members || [];
      const currentAdmins = project?.admins || [];

      const effectiveMembers = [
        ...currentMembers.filter((m) => !changes.removedMembers.includes(m)),
        ...changes.addedMembers,
      ];

      const effectiveAdmins = [
        ...currentAdmins.filter((a) => !changes.removedAdmins.includes(a)),
        ...changes.addedAdmins,
      ];

      return { members: effectiveMembers, admins: effectiveAdmins };
    };

    // Check if member is already in target project
    const targetEffective = getEffectiveMembers(toProjectId);
    const isAlreadyInTarget =
      targetEffective.members.includes(memberEmail) || targetEffective.admins.includes(memberEmail);

    if (isAlreadyInTarget) {
      showErrorToast({
        type: "smart_matching",
        message: "Member is already in this project",
        canRetry: false,
      });
      return;
    }

    // Check source project
    const sourceProject = displayProjects.find((p) => p.projId === fromProjectId);
    const isAdminInSource = sourceProject?.admins?.includes(memberEmail);

    // Update preview changes
    setPreviewChanges((prev) => {
      const newChanges = { ...prev };

      // Initialize project changes if not exists
      if (!newChanges[toProjectId]) {
        newChanges[toProjectId] = {
          addedMembers: [],
          removedMembers: [],
          addedAdmins: [],
          removedAdmins: [],
        };
      }

      if (fromProjectId === "unassigned") {
        // AI suggested member - just add to target if not already added
        if (
          !newChanges[toProjectId].addedMembers.includes(memberEmail) &&
          !newChanges[toProjectId].addedAdmins.includes(memberEmail)
        ) {
          newChanges[toProjectId].addedMembers.push(memberEmail);
        }
      } else {
        // Initialize source project changes if not exists
        if (!newChanges[fromProjectId]) {
          newChanges[fromProjectId] = {
            addedMembers: [],
            removedMembers: [],
            addedAdmins: [],
            removedAdmins: [],
          };
        }

        if (isAdminInSource) {
          // Admin can be in multiple projects - copy (avoid duplicates)
          if (!newChanges[toProjectId].addedAdmins.includes(memberEmail)) {
            newChanges[toProjectId].addedAdmins.push(memberEmail);
          }
        } else {
          // Regular member - move (remove from source, add to target)
          if (!newChanges[fromProjectId].removedMembers.includes(memberEmail)) {
            newChanges[fromProjectId].removedMembers.push(memberEmail);
          }
          if (!newChanges[toProjectId].addedMembers.includes(memberEmail)) {
            newChanges[toProjectId].addedMembers.push(memberEmail);
          }
        }
      }

      return newChanges;
    });

    const actionType = isAdminInSource ? "copied" : "moved";
    toast.success(`Member ${actionType} in preview! Click "Confirm Assignment" to apply.`);
  };

  const totalProjects = allProjects?.length || 0;

  const allProjectsData = allProjects || [];

  // 根据用户角色过滤项目
  const displayProjects =
    userRole === "admin"
      ? allProjectsData // 管理员显示所有项目
      : allProjectsData.filter(
          (proj) =>
            // 普通用户只显示自己参与的项目
            proj.members?.includes(userId) || proj.admins?.includes(userId)
        );

  const activeProjects = displayProjects.filter(
    (proj) => (proj.members?.length || 0) > 0 || (proj.admins?.length || 0) > 0
  ).length;

  return (
    <>
      {/* Loading overlay for applying team groups */}
      <LoadingOverlay
        isVisible={isPending}
        message="Processing Team Groups..."
        description="Applying new team group configuration, please wait..."
      />

      {/* Loading overlay for Smart Matching preview */}
      <LoadingOverlay
        isVisible={isPreviewLoading}
        message="Generating Smart Matching Preview..."
        description="Analyzing team compatibility and generating optimal member assignments..."
      />

      <div className="flex h-auto overflow-hidden rounded-lg bg-background">
        {/* Left Sidebar */}
        <div className="w-80 bg-card border-r border-border flex flex-col">
          {/* Header */}
          <div className="p-6 border-b border-border bg-muted text-foreground">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-card border border-transparent rounded-lg">
                <Briefcase className="h-6 w-6" />
              </div>
              <h2 className="font-app-display text-xl">Team Management</h2>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-card border border-transparent p-3 rounded-lg">
                <div className="text-2xl font-bold">{totalProjects}</div>
                <div className="text-xs opacity-90">Total Teams</div>
              </div>
              <div className="bg-card border border-transparent p-3 rounded-lg">
                <div className="text-2xl font-bold">{activeProjects}</div>
                <div className="text-xs opacity-90">Active</div>
              </div>
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-4">
            <div className="space-y-4">
              <div className="text-sm font-medium text-muted-foreground">Team Overview</div>
              <Card className="border-0">
                <CardContent className="p-4">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Total Teams</span>
                      <Badge variant="secondary">{totalProjects}</Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Active Teams</span>
                      <Badge variant="default">{activeProjects}</Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Role</span>
                      <span className="text-sm font-medium">
                        {userRole === "admin" ? "Admin" : "Member"}
                      </span>
                    </div>
                    <Separator />
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Total Members</span>
                      <Badge variant="outline">
                        {orgData
                          ? (orgData.admins?.length || 0) + (orgData.members?.length || 0)
                          : 0}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Actions */}
          <div className="p-4 border-t border-border bg-muted/50">
            <div className="space-y-2">
              {/* Add New Team - Direct invitation without AI matching */}
              <AddNewTeamDialog
                orgId={orgId}
                onTeamCreated={handleProjectCreated}
                totalProjects={totalProjects}
              />

              {/* Smart Matching - Only for admins */}
              {userRole === "admin" && (
                <>
                  <Button
                    onClick={handleSmartMatching}
                    disabled={
                      isPending ||
                      isPreviewLoading ||
                      (orgData ? (orgData.members?.length || 0) === 0 : true)
                    }
                    className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                    size="sm"
                  >
                    <Shuffle className="h-4 w-4 mr-2" />
                    Smart Matching
                  </Button>

                  {/* Smart Matching Error Display */}
                  {smartMatchingError && (
                    <ErrorDisplay error={smartMatchingError} className="mt-2 text-sm" />
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right Content Area */}
        <div className="flex flex-1 flex-col bg-card">
          {/* Team Generation Results */}
          {/* {output && parsedOutput && parsedOutput.groups && (
                    <div className="p-6 border-b border-border bg-blue-50">
                        <h3 className="text-lg font-semibold text-foreground mb-4">
                            Generated Team Groups
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                            {parsedOutput.groups.map((group, index) => (
                                <div
                                    key={index}
                                    className="bg-card p-4 rounded-lg shadow-sm border"
                                >
                                    <h4 className="font-medium text-foreground mb-2">
                                        Group {index + 1}
                                    </h4>
                                    <ul className="space-y-1">
                                        {group.map((member, memberIndex) => (
                                            <li
                                                key={memberIndex}
                                                className="text-sm text-muted-foreground flex items-center gap-2"
                                            >
                                                <Users className="h-3 w-3" />
                                                {member}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                        <div className="flex justify-end space-x-4">
                            <Button disabled={isPending} onClick={handleAccept}>
                                {isPending ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Accepting Groups...
                                    </>
                                ) : (
                                    "Accept Groups"
                                )}
                            </Button>
                            <Button
                                variant="secondary"
                                onClick={() => setOutput("")}
                            >
                                Cancel
                            </Button>
                        </div>
                    </div>
                )} */}

          {/* Content Header */}
          <div className="bg-card p-6 border-b border-border">
            <h3 className="text-lg font-semibold text-foreground">Team Overview</h3>
            <p className="text-sm text-muted-foreground">Manage and monitor all your teams</p>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-6">
            <div className="space-y-6">
              {displayProjects.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[...displayProjects]
                    .sort((a, b) => (a.title || "").localeCompare(b.title || ""))
                    .map((proj) => (
                      <div key={proj.projId} className="group">
                        <ProjectCard
                          orgId={orgId}
                          projId={proj.projId}
                          projectName={proj.title}
                          members={proj.members}
                          admins={proj.admins}
                          tasks={[]}
                          taskCounts={proj.taskCounts}
                          backgroundImage=""
                        />
                      </div>
                    ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="mx-auto max-w-md rounded-xl border border-border bg-muted/60 p-6">
                    <Folder className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-foreground mb-2">
                      {userRole === "admin" ? "Welcome to Team Management!" : "No teams assigned"}
                    </h3>
                    <p className="text-muted-foreground mb-4">
                      {userRole === "admin"
                        ? "Start creating your first team, experience the new task pool management system"
                        : "Wait for admins to create teams and assign you"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Smart Matching Preview Dialog */}
      <AlertDialog open={isPreviewDialogOpen} onOpenChange={setIsPreviewDialogOpen}>
        <AlertDialogContent className="max-w-7xl max-h-[90vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Shuffle className="h-5 w-5" />
              Smart Matching Preview
            </AlertDialogTitle>
          </AlertDialogHeader>

          {previewData && (
            <div className="space-y-6">
              {/* Statistics */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                <div className="bg-muted p-3 rounded-lg">
                  <div className="text-lg font-semibold text-brand">
                    {previewData.totalUnassigned}
                  </div>
                  <div className="text-xs">Total Unassigned</div>
                </div>
                <div className="bg-muted p-3 rounded-lg">
                  <div className="text-lg font-semibold text-green-700 dark:text-green-400">
                    {previewData.totalAssigned || 0}
                  </div>
                  <div className="text-xs">Will Be Assigned</div>
                </div>
                <div className="bg-muted p-3 rounded-lg">
                  <div className="text-lg font-semibold text-foreground">
                    {previewData.totalProjectsNeedingMembers}
                  </div>
                  <div className="text-xs">Projects Involved</div>
                </div>
                <div className="bg-muted p-3 rounded-lg">
                  <div className="text-lg font-semibold text-orange-700 dark:text-orange-400">
                    {Math.round(
                      previewData.preview?.reduce((sum, p) => {
                        const score = p.aiMatchingScore ?? 0;
                        return sum + score;
                      }, 0) / (previewData.preview?.length || 1) || 0
                    )}
                  </div>
                  <div className="text-xs">Avg Match Score</div>
                </div>
              </div>

              {/* DndKit-based Drag & Drop Component */}
              <SmartMatchingDragDrop
                projects={displayProjects}
                previewData={previewData}
                previewChanges={previewChanges}
                onMemberTransfer={handlePreviewMemberTransfer}
              />
            </div>
          )}

          <AlertDialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsPreviewDialogOpen(false);
                setPreviewData(null);
                setPreviewChanges({});
              }}
              disabled={isPending || transferLoading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmAssignment}
              disabled={isPending}
              className="bg-primary hover:bg-primary/90"
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Assigning...
                </>
              ) : (
                "Confirm Assignment"
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default ProjTab;
