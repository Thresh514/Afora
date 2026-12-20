"use client";
import { getGroupTeams, getGroup } from "@/lib/client-queries";
import { invalidateWorkspace, useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { useState } from "react";
import { Button } from "./ui/button";
import {
  previewSmartAssignment,
  applyGroupAssignments,
  setAllowMemberTeamCreation,
} from "@/lib/client-actions";
import { toast } from "sonner";
import ProjectCard from "./ProjectCard";
import { Folder, Briefcase, Shuffle } from "lucide-react";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Separator } from "./ui/separator";
import { Switch } from "./ui/switch";
import { Label } from "./ui/label";
import ErrorDisplay, { ErrorInfo, showErrorToast } from "./ErrorDisplay";
import AddNewTeamDialog from "./AddNewTeamDialog";
import LoadingOverlay from "./LoadingOverlay";
import SmartMatchingPreview from "./SmartMatchingPreview";
import type { MatchingPreview } from "@/lib/smart-matching-draft";

const ProjTab = ({
  orgId,
  userRole,
  userId,
}: {
  userId: string;
  userRole: string;
  orgId: string;
}) => {
  const [previewData, setPreviewData] = useState<MatchingPreview | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isUpdatingMemberCreate, setIsUpdatingMemberCreate] = useState(false);

  // Error handling state
  const [smartMatchingError, setSmartMatchingError] = useState<ErrorInfo | null>(null);

  const [allProjects] = useWorkspaceQuery(`teams:${orgId}`, () => getGroupTeams(orgId));
  const [orgData] = useWorkspaceQuery(`group:${orgId}`, () => getGroup(orgId));

  const handleProjectCreated = () => {
    invalidateWorkspace();
  };

  const handleSmartMatching = async () => {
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
      const result = await previewSmartAssignment(orgId, 3);

      if (result.success) {
        setPreviewData(result);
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

  const handleAllowMemberTeamCreation = async (allowed: boolean) => {
    setIsUpdatingMemberCreate(true);
    try {
      const result = await setAllowMemberTeamCreation(orgId, allowed);
      if (!result.success) {
        toast.error(result.message || "Failed to update team creation setting");
        return;
      }
      toast.success(
        allowed ? "Members can now create teams" : "Members can no longer create teams"
      );
    } catch (error) {
      console.error("Error updating member team creation setting:", error);
      toast.error("Failed to update team creation setting");
    } finally {
      setIsUpdatingMemberCreate(false);
    }
  };

  const totalProjects = allProjects?.length || 0;

  const allProjectsData = allProjects || [];
  const isAdmin = userRole === "admin";
  const canCreateTeam = isAdmin || Boolean(orgData?.allowMemberTeamCreation);

  // 根据用户角色过滤项目
  const displayProjects = isAdmin
    ? allProjectsData // 管理员显示所有项目
    : allProjectsData.filter(
        (proj) =>
          // 普通用户只显示自己参与的项目
          proj.members?.includes(userId) || proj.admins?.includes(userId)
      );

  const activeProjects = displayProjects.filter(
    (proj) => (proj.members?.length || 0) > 0 || (proj.admins?.length || 0) > 0
  ).length;

  const teamCards = (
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
                  canDelete={isAdmin}
                />
              </div>
            ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <div className="mx-auto max-w-md rounded-xl border border-border bg-muted/60 p-6">
            <Folder className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">
              {isAdmin ? "Welcome to Team Management!" : "No teams assigned"}
            </h3>
            <p className="text-muted-foreground mb-4">
              {isAdmin
                ? "Start creating your first team, experience the new task pool management system"
                : canCreateTeam
                  ? "Create a team or wait for admins to assign you"
                  : "Wait for admins to create teams and assign you"}
            </p>
          </div>
        </div>
      )}
    </div>
  );

  const matchingPreview = previewData && (
    <SmartMatchingPreview
      preview={previewData}
      onClose={() => setPreviewData(null)}
      onApply={async (updates) => {
        const result = await applyGroupAssignments(orgId, updates);
        if (!result.success) throw new Error(result.message || "Failed to apply assignments");
        invalidateWorkspace();
        toast.success("Team assignments updated");
      }}
    />
  );

  if (!isAdmin) {
    return (
      <>
        <div className="flex flex-col overflow-hidden rounded-lg bg-card">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border bg-card p-6">
            <div>
              <h3 className="text-lg font-semibold text-foreground">Team Overview</h3>
            </div>
            {canCreateTeam && (
              <AddNewTeamDialog
                orgId={orgId}
                onTeamCreated={handleProjectCreated}
                totalProjects={totalProjects}
                fullWidth={false}
              />
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-6">{teamCards}</div>
        </div>
      </>
    );
  }

  return (
    <>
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
                      <span className="text-sm font-medium">Admin</span>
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
            <div className="space-y-3">
              <AddNewTeamDialog
                orgId={orgId}
                onTeamCreated={handleProjectCreated}
                totalProjects={totalProjects}
              />

              <div className="flex items-start justify-between gap-3 rounded-lg bg-card p-3">
                <div className="space-y-1">
                  <Label htmlFor="allow-member-team-creation" className="text-sm font-medium">
                    Allow members to create teams
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Members can create their own teams when this is on.
                  </p>
                </div>
                <Switch
                  id="allow-member-team-creation"
                  checked={Boolean(orgData?.allowMemberTeamCreation)}
                  disabled={isUpdatingMemberCreate || !orgData}
                  onCheckedChange={handleAllowMemberTeamCreation}
                />
              </div>

              <Button
                onClick={handleSmartMatching}
                disabled={isPreviewLoading || !orgData || totalProjects === 0}
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                size="sm"
              >
                <Shuffle className="h-4 w-4 mr-2" />
                Smart Matching
              </Button>

              {smartMatchingError && (
                <ErrorDisplay error={smartMatchingError} className="mt-2 text-sm" />
              )}
            </div>
          </div>
        </div>

        {/* Right Content Area */}
        <div className="flex flex-1 flex-col bg-card">
          <div className="bg-card p-6 border-b border-border">
            <h3 className="text-lg font-semibold text-foreground">Team Overview</h3>
          </div>

          <div className="flex-1 overflow-y-auto p-6">{teamCards}</div>
        </div>
      </div>

      {matchingPreview}
    </>
  );
};

export default ProjTab;
