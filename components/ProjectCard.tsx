"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FolderOpen, Users, ArrowRight, MoreVertical, Trash } from "lucide-react";
import { Task } from "@/types/types";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useState, useTransition } from "react";
import { deleteProject } from "@/lib/client-actions";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface ProjectCardProps {
  projectName: string;
  backgroundImage: string;
  tasks: Task[];
  taskCounts?: { total: number; completed: number };
  projId: string;
  orgId: string;
  members?: string[];
  admins?: string[];
  canDelete?: boolean;
}

const ProjectCard = ({
  projId,
  orgId,
  projectName = "Sample Team",
  tasks = [],
  taskCounts,
  members = [],
  admins = [],
  canDelete = false,
}: ProjectCardProps) => {
  const router = useRouter();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Calculate actual values based on real data
  const memberCount = members.length + admins.length;
  const taskCount = taskCounts?.total ?? tasks.length;
  const completedTasks = taskCounts?.completed ?? tasks.filter((task) => task.isCompleted).length;
  const progress = taskCount > 0 ? Math.round((completedTasks / taskCount) * 100) : 0;

  const handleDeleteProject = () => {
    startTransition(async () => {
      try {
        const result = await deleteProject(projId);
        if (result.success) {
          toast.success("Team deleted successfully!");
          setIsDeleteDialogOpen(false);
          // Refresh the page to update the team list
          router.refresh();
        } else {
          toast.error(result.message || "Failed to delete team");
        }
      } catch (error) {
        toast.error("Failed to delete team");
        console.error("Delete team error:", error);
      }
    });
  };

  return (
    <a href={`/org/${orgId}/proj/${projId}`} className="block group">
      <Card className="h-full w-full overflow-hidden border border-border/70 bg-card">
        {/* Header */}
        <CardHeader className="p-0 relative">
          <div className="h-32 border-b border-border bg-muted relative overflow-hidden">
            {/* Content */}
            <div className="relative p-4 h-full flex flex-col justify-between">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-1 text-muted-foreground text-sm">
                  <Users className="h-3 w-3" />
                  <span>{memberCount}</span>
                </div>

                {canDelete && (
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground hover:bg-accent"
                        onClick={(e) => e.preventDefault()}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="start"
                        side="left"
                        className="workspace-float z-50 min-w-[8rem] overflow-hidden rounded-md border border-border/80 bg-popover p-1 text-popover-foreground animate-in slide-in-from-right-2"
                      >
                        <DropdownMenu.Item
                          className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm text-destructive outline-none transition-colors hover:bg-destructive/10 data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
                          onClick={(e) => {
                            e.preventDefault();
                            setIsDeleteDialogOpen(true);
                          }}
                        >
                          <Trash className="mr-2 h-4 w-4" />
                          Delete Team
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                )}
              </div>
              <h2 className="font-app-display text-xl text-foreground mb-1 group-hover:text-brand transition-colors">
                {projectName}
              </h2>
            </div>
          </div>
        </CardHeader>

        {/* Content */}
        <CardContent className="p-4 space-y-4">
          {/* Progress section */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-medium text-foreground">Progress</h3>
              <span className="text-sm font-semibold text-foreground">{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-brand transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{completedTasks} completed</span>
              <span>{taskCount - completedTasks} remaining</span>
            </div>
          </div>

          {/* Action button */}
          <Button
            variant="outline"
            className="w-full transition-all duration-300 group-hover:border-border group-hover:bg-accent"
          >
            <FolderOpen className="h-4 w-4 mr-2" />
            View Team
            <ArrowRight className="h-4 w-4 ml-2 group-hover:translate-x-1 transition-transform duration-300" />
          </Button>
        </CardContent>
      </Card>

      {canDelete && (
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the team &quot;
                {projectName}&quot; and all its stages and tasks.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsDeleteDialogOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDeleteProject} disabled={isPending}>
                {isPending ? "Deleting..." : "Delete"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </a>
  );
};

export default ProjectCard;
