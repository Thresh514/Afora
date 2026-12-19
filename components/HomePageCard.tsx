import { UserOrgData } from "@/types/types";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Copy, Eye, EyeOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { deleteOrg } from "@/lib/client-actions";
import { useRouter } from "next/navigation";

interface HomePageCardProps {
  org: UserOrgData & { title: string; description: string };
}

function HomePageCard({ org }: HomePageCardProps) {
  const [showAccessCode, setShowAccessCode] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [orgNameInput, setOrgNameInput] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  if (!org?.orgId) return null;

  const basePath = `/org/${org.orgId}`;
  const orgName = org.title || "";
  const canDelete = orgNameInput.trim() === orgName.trim();

  const handleDelete = async () => {
    if (!canDelete || !org.orgId) return;

    startTransition(async () => {
      const { success } = await deleteOrg(org.orgId);

      if (success) {
        toast.success("Organization deleted successfully");
        setIsDeleteDialogOpen(false);
        setOrgNameInput("");
        router.refresh();
      } else {
        toast.error("Failed to delete organization");
      }
    });
  };

  return (
    <div className="w-96">
      <div className="relative flex flex-col rounded-2xl overflow-hidden border border-border bg-card group">
        <Link href={basePath} className="block flex-1">
          <div className="flex flex-col h-96">
            {/* Header Section */}
            <div className="relative">
              <div className="absolute inset-0 border-b border-border bg-muted" />
              <div className="absolute inset-0 bg-foreground/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <div className="relative py-8 px-6">
                <h1
                  title={org.title}
                  className="font-app-display text-3xl text-foreground truncate"
                >
                  {org.title}
                </h1>
              </div>
            </div>

            {/* Content Section */}
            <div className="flex-1 bg-card p-6">
              <div className="space-y-6">
                {/* Description */}
                <div className="border-t border-border/70 pt-4">
                  <h2 className="text-md text-foreground mb-2">Description:</h2>
                  <p
                    title={org.description}
                    className="text-sm text-muted-foreground leading-relaxed line-clamp-3"
                  >
                    {org.description}
                  </p>
                </div>

                {/* Access Code */}
                <div className="border-t border-border/70 pt-4 space-y-3">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    Access Code
                  </div>
                  <div className="flex items-center gap-2 bg-muted/50 p-2 rounded-lg">
                    <code className="text-sm font-mono font-medium text-foreground select-all flex-1">
                      {showAccessCode ? org.orgId : "••••••••"}
                    </code>
                    <button
                      type="button"
                      className="focus:outline-none hover:bg-muted p-1.5 rounded-md transition-colors"
                      onClick={(e) => {
                        e.preventDefault();
                        setShowAccessCode((v) => !v);
                      }}
                      title={showAccessCode ? "Hide" : "Show"}
                    >
                      {showAccessCode ? (
                        <EyeOff className="w-4 h-4 text-muted-foreground dark:text-muted-foreground" />
                      ) : (
                        <Eye className="w-4 h-4 text-muted-foreground dark:text-muted-foreground" />
                      )}
                    </button>
                    <button
                      type="button"
                      className="focus:outline-none hover:bg-muted p-1.5 rounded-md transition-colors"
                      onClick={(e) => {
                        e.preventDefault();
                        navigator.clipboard.writeText(org.orgId);
                        toast.success("Access code copied to clipboard!");
                      }}
                    >
                      <Copy className="w-4 h-4 text-muted-foreground dark:text-muted-foreground" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Link>

        {/* Delete Icon Button - Bottom Right */}
        <div className="absolute bottom-4 right-4 z-10">
          <Dialog
            open={isDeleteDialogOpen}
            onOpenChange={(open) => {
              setIsDeleteDialogOpen(open);
              if (!open) {
                setOrgNameInput("");
              }
            }}
          >
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-10 w-10 rounded-full border border-border bg-card/90 text-muted-foreground transition-all hover:bg-accent hover:text-foreground"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDeleteDialogOpen(true);
                }}
                title="Delete Organization"
              >
                <Trash2 className="w-5 h-5" />
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Confirm Delete Organization</DialogTitle>
                <DialogDescription>
                  This action will permanently delete this organization and all its contents,
                  removing all members. This action cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="org-name">
                    Please type the organization name{" "}
                    <span className="font-semibold text-destructive">{orgName}</span> to confirm
                    deletion:
                  </Label>
                  <Input
                    id="org-name"
                    value={orgNameInput}
                    onChange={(e) => setOrgNameInput(e.target.value)}
                    placeholder="Enter organization name"
                    disabled={isPending}
                  />
                </div>
              </div>
              <DialogFooter className="sm:justify-end gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={!canDelete || isPending}
                >
                  {isPending ? "Deleting..." : "Delete"}
                </Button>
                <DialogClose asChild>
                  <Button type="button" variant="secondary">
                    Cancel
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
}

export default HomePageCard;
