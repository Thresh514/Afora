"use client";

import { getTeam } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { useUser } from "@/lib/auth-client";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { checkAdminUserParticipation } from "@/lib/client-queries";
import { toggleAdminUserParticipation } from "@/lib/client-actions";
import { toast } from "sonner";
import { Users, UserCog } from "lucide-react";

export default function AdminUserParticipation() {
  const params = useParams();
  const { user } = useUser();
  const projId = params.projId as string;

  const [isParticipating, setIsParticipating] = useState(false);

  const [isUpdating, setIsUpdating] = useState(false);

  // 获取项目数据来检查用户是否是admin
  const [projectDoc, projectLoading] = useWorkspaceQuery(projId ? `team:${projId}` : null, () =>
    getTeam(projId)
  );

  const project = projectDoc;
  const userEmail = user?.email;
  const isAdmin = userEmail && project?.groupRole === "admin";

  const [participation, isLoading] = useWorkspaceQuery(
    isAdmin ? `participation:${projId}` : null,
    () => checkAdminUserParticipation(projId)
  );
  useEffect(() => {
    if (participation?.success) setIsParticipating(participation.participating);
  }, [participation]);

  const handleToggle = async (checked: boolean) => {
    setIsUpdating(true);
    try {
      const result = await toggleAdminUserParticipation(projId, checked);

      if (result.success) {
        setIsParticipating(checked);
        toast.success(result.message);
      } else {
        toast.error(result.message || "Failed to update participation status");
      }
    } catch (error) {
      console.error("Error toggling participation:", error);
      toast.error("An unexpected error occurred");
    } finally {
      setIsUpdating(false);
    }
  };

  // 如果还在加载项目数据，或者用户不是admin，不显示组件
  if (projectLoading || isLoading || !isAdmin || !projId) {
    return null;
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserCog className="h-5 w-5 text-brand" />
          Admin User Participation
        </CardTitle>
        <CardDescription>
          As an admin, you can choose to also participate in user activities like task assignments
          and team matching.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center space-x-2">
          <Switch
            id="admin-user-participation"
            checked={isParticipating}
            onCheckedChange={handleToggle}
            disabled={isUpdating}
          />
          <Label htmlFor="admin-user-participation" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            {isParticipating
              ? "Participating in user activities"
              : "Admin-only mode (not participating in user activities)"}
          </Label>
        </div>
        {isParticipating && (
          <p className="text-sm text-muted-foreground mt-2">
            You will be included in task assignments, team matching, and other user activities.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
