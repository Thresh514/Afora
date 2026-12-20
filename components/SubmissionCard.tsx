"use client";
import React, { useState, useEffect, useTransition } from "react";
// Card components removed - now using direct div layout
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { File, X, Upload, Loader, Clock7, Check, Target } from "lucide-react";
import { Task } from "@/types/types";
import { toast } from "sonner";
import { getTaskFiles } from "@/lib/client-queries";
import { prepareTaskFileUpload, finishTaskFileUpload } from "@/actions/files";
import { invalidateWorkspace, useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { useUser } from "@/lib/auth-client";
import { useProfileAvatarMap } from "@/hooks/useProfileAvatarMap";

interface FileItem {
  id: string;
  file: File;
}
interface DownloadableFile {
  id: string;
  name: string;
  url: string;
}

const SubmissionCard = ({
  task,
  projId,
  stageId,
  taskId,
  taskLocked,
}: {
  task: Task;
  projId: string;
  stageId: string;
  taskId: string;
  taskLocked: boolean;
}) => {
  const { user } = useUser();
  const { getName: assigneeName } = useProfileAvatarMap(task?.assignee ? [task.assignee] : []);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmittingPending, startSubmittingTransition] = useTransition();
  const [submitted] = useWorkspaceQuery(`files:${projId}:${stageId}:${taskId}`, () =>
    getTaskFiles(projId, stageId, taskId)
  );
  const submittedFiles: DownloadableFile[] = submitted || [];

  useEffect(() => {
    const handleDragEnter = (e: DragEvent) => {
      e.preventDefault();
      setIsDragging(true);
    };

    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault();
      if (!e.relatedTarget) {
        setIsDragging(false);
      }
    };

    window.addEventListener("dragenter", handleDragEnter);
    window.addEventListener("dragleave", handleDragLeave);

    return () => {
      window.removeEventListener("dragenter", handleDragEnter);
      window.removeEventListener("dragleave", handleDragLeave);
    };
  }, []);

  const handleFiles = (newFiles: FileList) => {
    const newFileItems = Array.from(newFiles).map((file) => ({
      id: crypto.randomUUID(),
      file,
    }));
    setFiles((prev) => [...prev, ...newFileItems]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((file) => file.id !== id));
    const fileUploadInput = document.getElementById("fileUpload") as HTMLInputElement;
    if (fileUploadInput) {
      fileUploadInput.value = "";
    }
  };

  const handleSubmit = () => {
    startSubmittingTransition(async () => {
      try {
        const totalSize = files.reduce((acc, { file }) => acc + file.size, 0);
        if (totalSize > 10 * 1024 * 1024) {
          // 10 MB
          throw new Error("Total file size exceeds 10 MB.");
        }
        await Promise.all(
          files.map(async ({ file }) => {
            const type = file.type || "application/octet-stream";
            const { key, url } = await prepareTaskFileUpload(
              projId,
              stageId,
              taskId,
              file.name,
              type,
              file.size
            );
            const response = await fetch(url, {
              method: "PUT",
              body: file,
              headers: { "Content-Type": type, "If-None-Match": "*" },
            });
            if (!response.ok) throw new Error("File upload failed");
            await finishTaskFileUpload(projId, stageId, taskId, key, file.name, type, file.size);
          })
        );
        toast.success("Files uploaded successfully!");
        setFiles([]);
        invalidateWorkspace();
      } catch (error) {
        if (error instanceof Error) {
          toast.error(`Failed to upload files: ${error.message}`);
        } else {
          toast.error("Failed to upload files due to an unknown error.");
        }
        console.error("Upload error:", error);
      }
    });
  };

  return (
    <>
      <div className="w-full space-y-6">
        {/* Submitted Files Section */}
        {submittedFiles.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              Submitted Files
            </h4>
            <div className="grid grid-cols-1 gap-3">
              {submittedFiles.map(({ id, name, url }) => (
                <div
                  key={id}
                  className="rounded-lg border border-green-500/25 bg-green-500/10 p-3 transition-colors hover:bg-green-500/15"
                >
                  <div className="flex items-center space-x-3">
                    <File className="h-5 w-5 text-green-700 dark:text-green-400" />
                    <div className="flex-1 min-w-0">
                      <a
                        href={url}
                        download={name}
                        className="block truncate text-sm font-medium text-green-800 hover:text-green-900 hover:underline dark:text-green-300 dark:hover:text-green-200"
                        title={name}
                      >
                        {name}
                      </a>
                      <p className="text-xs text-green-700 dark:text-green-400">Submitted</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Pending Files Section */}
        {files.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Clock7 className="h-4 w-4 text-orange-500" />
              Files to Submit
            </h4>
            <div className="grid grid-cols-1 gap-3">
              {files.map(({ id, file }) => (
                <div
                  key={id}
                  className="rounded-lg border border-orange-500/25 bg-orange-500/10 p-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3 flex-1 min-w-0">
                      <File className="h-5 w-5 text-orange-700 dark:text-orange-400" />
                      <div className="flex-1 min-w-0">
                        <p
                          className="truncate text-sm font-medium text-orange-800 dark:text-orange-300"
                          title={file.name}
                        >
                          {file.name}
                        </p>
                        <p className="text-xs text-orange-700 dark:text-orange-400">
                          {(file.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => removeFile(id)}
                      className="rounded-md p-1 transition-colors hover:bg-orange-500/20"
                      title="Remove file"
                    >
                      <X className="h-4 w-4 text-orange-700 dark:text-orange-400" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* File Upload Section */}
        {!task?.isCompleted && (
          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Upload className="h-4 w-4 text-brand" />
              Upload Files
            </h4>

            {/* Check if user is assigned to this task */}
            {task?.assignee === user?.email ? (
              <>
                <div
                  className="border border-dashed border-border rounded-lg p-6 text-center hover:border-brand/40 transition-colors bg-muted/50 hover:bg-brand/5"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDrop}
                >
                  <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground mb-2">
                    Drag & drop files here, or{" "}
                    <label className="cursor-pointer font-medium text-brand hover:text-brand/80">
                      browse
                      <Input
                        id="fileUpload"
                        type="file"
                        onChange={(e) => e.target.files && handleFiles(e.target.files)}
                        multiple
                        className="hidden"
                        disabled={taskLocked}
                      />
                    </label>
                  </p>
                  <p className="text-xs text-muted-foreground">Maximum file size: 10MB total</p>
                </div>

                {/* Submit Button */}
                {files.length > 0 && (
                  <Button
                    onClick={handleSubmit}
                    disabled={isSubmittingPending || taskLocked}
                    className="w-full"
                  >
                    {isSubmittingPending ? (
                      <>
                        <Loader className="h-4 w-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4 mr-2" />
                        Submit {files.length} File
                        {files.length > 1 ? "s" : ""}
                      </>
                    )}
                  </Button>
                )}
              </>
            ) : (
              <div className="text-center py-6 bg-muted/50 rounded-lg border border-border">
                <div className="flex flex-col items-center space-y-3">
                  <Target className="h-8 w-8 text-muted-foreground" />
                  <div className="space-y-1">
                    <p className="text-foreground font-medium text-sm">
                      {task?.assignee
                        ? "This task is assigned by others"
                        : "This task is unassigned"}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {task?.assignee
                        ? `Assigned to: ${assigneeName(task.assignee)}`
                        : "No one has been assigned to this task yet"}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      You can browse other tasks in the team
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {isDragging && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/20 backdrop-blur-sm"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          onDragLeave={() => setIsDragging(false)}
        >
          <div className="bg-card p-4 md:p-8 rounded-lg flex flex-col items-center space-y-4">
            <Upload className="h-8 w-8 md:h-12 md:w-12 text-muted-foreground" />
            <p className="text-sm md:text-base text-muted-foreground">Drop your files here</p>
          </div>
        </div>
      )}
    </>
  );
};

export default SubmissionCard;
