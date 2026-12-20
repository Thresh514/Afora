import { UserOrgData } from "@/types/types";
import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { LogOut, Star, Trash2 } from "lucide-react";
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
import { deleteOrg, leaveGroup, setGroupStarred } from "@/lib/client-actions";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import type { MouseEvent } from "react";

interface HomePageCardProps {
  org: UserOrgData & { title: string; description: string; backgroundImage?: string };
}

function HomePageCard({ org }: HomePageCardProps) {
  const [isActionDialogOpen, setIsActionDialogOpen] = useState(false);
  const [orgNameInput, setOrgNameInput] = useState("");
  const [isPending, startTransition] = useTransition();
  const [isStarring, setIsStarring] = useState(false);
  const router = useRouter();
  if (!org?.orgId) return null;

  const basePath = `/org/${org.orgId}`;
  const orgName = org.title || "";
  const isAdmin = org.role === "admin";
  const canDelete = orgNameInput.trim() === orgName.trim();
  const starred = Boolean(org.starred);
  const banner = org.backgroundImage || "";

  const handleDelete = async () => {
    if (!canDelete || !org.orgId) return;

    startTransition(async () => {
      const { success } = await deleteOrg(org.orgId);

      if (success) {
        toast.success("Group deleted successfully");
        setIsActionDialogOpen(false);
        setOrgNameInput("");
        router.refresh();
      } else {
        toast.error("Failed to delete group");
      }
    });
  };

  const handleLeave = async () => {
    if (!org.orgId) return;

    startTransition(async () => {
      const { success, message } = await leaveGroup(org.orgId);

      if (success) {
        toast.success("You left the group");
        setIsActionDialogOpen(false);
        router.refresh();
      } else {
        toast.error(message || "Failed to leave group");
      }
    });
  };

  const handleStar = async (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!org.orgId || isStarring) return;
    setIsStarring(true);
    try {
      const result = await setGroupStarred(org.orgId, !starred);
      if (!result.success) {
        toast.error(result.message || "Failed to update star");
      }
    } catch (error) {
      console.error("Error updating group star:", error);
      toast.error("Failed to update star");
    } finally {
      setIsStarring(false);
    }
  };

  return (
    <div className="w-full min-w-0">
      <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card">
        <Link href={basePath} className="block flex-1">
          <div className="flex flex-col">
            <div className="relative h-44 overflow-hidden">
              {banner ? (
                <>
                  <Image
                    src={banner}
                    alt=""
                    fill
                    unoptimized
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                  <div className="absolute inset-0 bg-black/35" />
                </>
              ) : (
                <div className="absolute inset-0 bg-muted" />
              )}
              <div className="relative flex h-full items-end px-6 pb-5 pt-12">
                <h3
                  title={org.title}
                  className={cn(
                    "font-app-display truncate text-3xl",
                    banner ? "text-white" : "text-foreground"
                  )}
                >
                  {org.title}
                </h3>
              </div>
            </div>

            <div className="bg-card px-6 pb-14 pt-4">
              {org.description ? (
                <p
                  title={org.description}
                  className="line-clamp-2 text-sm leading-relaxed text-muted-foreground"
                >
                  {org.description}
                </p>
              ) : null}
            </div>
          </div>
        </Link>

        <button
          type="button"
          className={cn(
            "absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border transition-colors",
            banner
              ? "border-white/30 bg-black/25 text-white hover:bg-black/40"
              : "border-border bg-card/90 text-muted-foreground hover:bg-accent hover:text-foreground",
            starred && "border-amber-300/70 bg-amber-400/90 text-amber-950 hover:bg-amber-400"
          )}
          onClick={handleStar}
          disabled={isStarring}
          title={starred ? "Unstar group" : "Star group"}
          aria-pressed={starred}
        >
          <Star className={cn("h-4 w-4", starred && "fill-current")} />
        </button>

        <div className="absolute bottom-4 right-4 z-10">
          <Dialog
            open={isActionDialogOpen}
            onOpenChange={(open) => {
              setIsActionDialogOpen(open);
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
                  setIsActionDialogOpen(true);
                }}
                title={isAdmin ? "Delete group" : "Exit group"}
              >
                {isAdmin ? <Trash2 className="w-5 h-5" /> : <LogOut className="w-5 h-5" />}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{isAdmin ? "Delete group" : "Exit group"}</DialogTitle>
                <DialogDescription>
                  {isAdmin
                    ? "This will permanently delete this group and all its contents, removing all members. This action cannot be undone."
                    : `You will leave ${orgName} and lose access to its teams.`}
                </DialogDescription>
              </DialogHeader>
              {isAdmin ? (
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="org-name">
                      Please type the group name{" "}
                      <span className="font-semibold text-destructive">{orgName}</span> to confirm
                      deletion:
                    </Label>
                    <Input
                      id="org-name"
                      value={orgNameInput}
                      onChange={(e) => setOrgNameInput(e.target.value)}
                      placeholder="Enter group name"
                      disabled={isPending}
                    />
                  </div>
                </div>
              ) : null}
              <DialogFooter className="gap-2 sm:justify-end">
                <Button
                  type="button"
                  variant="destructive"
                  onClick={isAdmin ? handleDelete : handleLeave}
                  disabled={isPending || (isAdmin && !canDelete)}
                >
                  {isPending
                    ? isAdmin
                      ? "Deleting..."
                      : "Leaving..."
                    : isAdmin
                      ? "Delete"
                      : "Exit"}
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
