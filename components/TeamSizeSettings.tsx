"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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

  if (!canEdit) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">Capacity</span>
      <Select
        value={draftSize.toString()}
        onValueChange={(value) => {
          const next = Number.parseInt(value, 10);
          if (!Number.isNaN(next)) setDraftSize(next);
        }}
        disabled={isSaving}
      >
        <SelectTrigger className="h-8 w-16" aria-label="Team capacity">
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
      {dirty && (
        <>
          <Button size="sm" disabled={isSaving} onClick={save}>
            {isSaving ? "Saving..." : "Save"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={isSaving}
            onClick={() => setDraftSize(savedSize)}
          >
            Cancel
          </Button>
        </>
      )}
      {dirty && draftSize < memberCount && (
        <span className="text-xs text-muted-foreground">Below current member count</span>
      )}
    </div>
  );
}
