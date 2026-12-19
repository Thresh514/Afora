"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateProjectTeamSize } from "@/lib/client-actions";
import { invalidateWorkspace } from "@/hooks/useWorkspaceQuery";

const TEAM_SIZE_OPTIONS = [2, 3, 4, 5, 6, 7, 8];

export default function TeamSizeSettings({
  projId,
  teamSize,
  memberCount,
  canEdit,
}: {
  projId: string;
  teamSize: number;
  memberCount: number;
  canEdit: boolean;
}) {
  const savedSize = teamSize || 3;
  const [draftSize, setDraftSize] = useState(savedSize);
  const [isSaving, setIsSaving] = useState(false);
  const options = TEAM_SIZE_OPTIONS.includes(savedSize)
    ? TEAM_SIZE_OPTIONS
    : [...TEAM_SIZE_OPTIONS, savedSize].sort((a, b) => a - b);
  const dirty = draftSize !== savedSize;

  useEffect(() => {
    setDraftSize(savedSize);
  }, [savedSize]);

  async function save() {
    if (!dirty || isSaving) return;
    setIsSaving(true);
    try {
      const result = await updateProjectTeamSize(projId, draftSize);
      if (!result.success) {
        toast.error(result.message || "Failed to update team size");
        return;
      }
      invalidateWorkspace();
      toast.success("Team size saved");
    } catch (error) {
      console.error("Error updating team size:", error);
      toast.error("Failed to update team size");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Team Size</CardTitle>
        <p className="text-sm text-muted-foreground">
          This capacity is used by Smart Matching and when adding members. Changes apply only after
          you save.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {memberCount} / {savedSize} members
        </p>
        {canEdit ? (
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={draftSize.toString()}
              onValueChange={(value) => {
                const next = Number.parseInt(value, 10);
                if (!Number.isNaN(next)) setDraftSize(next);
              }}
              disabled={isSaving}
            >
              <SelectTrigger className="w-24" aria-label="Team size">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {options.map((size) => (
                  <SelectItem key={size} value={size.toString()}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" disabled={!dirty || isSaving} onClick={save}>
              {isSaving ? "Saving..." : "Save"}
            </Button>
            {dirty && (
              <Button
                size="sm"
                variant="outline"
                disabled={isSaving}
                onClick={() => setDraftSize(savedSize)}
              >
                Cancel
              </Button>
            )}
          </div>
        ) : (
          <p className="text-sm font-medium">{savedSize}</p>
        )}
        {canEdit && dirty && draftSize < memberCount && (
          <p className="text-sm text-muted-foreground">
            This team already has {memberCount} members. Saving a smaller size will block new
            additions until the team is within capacity.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
