"use client";

import { getPublicProfile } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ExternalLink } from "lucide-react";

export default function PublicProfileDialog({
  email,
  open,
  onOpenChange,
}: {
  email: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [profile, loading, error] = useWorkspaceQuery(
    open && email ? `public-profile:${email.toLowerCase()}` : null,
    () => getPublicProfile(email)
  );
  const data = profile?.success ? profile : null;
  const name = data?.displayName || email;
  const initial = name.charAt(0).toUpperCase() || "?";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="bg-background/40 backdrop-blur-sm"
        className="gap-6 p-8 sm:max-w-lg"
      >
        <DialogHeader className="space-y-0">
          <DialogTitle>Profile</DialogTitle>
          <DialogDescription className="sr-only">Profile</DialogDescription>
        </DialogHeader>

        {loading ? (
          <p className="py-4 text-sm text-muted-foreground">Loading profile...</p>
        ) : error || !data ? (
          <p className="py-4 text-sm text-muted-foreground">This profile is unavailable.</p>
        ) : (
          <div className="space-y-8">
            <div className="flex items-center gap-5">
              <Avatar className="h-20 w-20">
                <AvatarImage src={data.avatarUrl || undefined} alt="" className="object-cover" />
                <AvatarFallback className="bg-muted text-2xl font-medium">{initial}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-app-display text-2xl text-foreground">{name}</p>
                  <Badge
                    variant="secondary"
                    className={
                      data.verified
                        ? "rounded-sm border border-emerald-500/20 bg-emerald-500/10 px-2 py-0 text-[0.65rem] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300"
                        : "rounded-sm px-2 py-0 text-[0.65rem] font-semibold uppercase tracking-wider"
                    }
                  >
                    {data.verified ? "Verified" : "Unverified"}
                  </Badge>
                </div>
                <p className="break-all text-sm text-muted-foreground">{data.email}</p>
              </div>
            </div>

            <dl className="space-y-5">
              {data.gender ? (
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Gender
                  </dt>
                  <dd className="mt-1.5 text-sm text-foreground">{data.gender}</dd>
                </div>
              ) : null}
              {data.demographic ? (
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Demographic
                  </dt>
                  <dd className="mt-1.5 text-sm text-foreground">{data.demographic}</dd>
                </div>
              ) : null}
              {data.portfolioUrl ? (
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Portfolio
                  </dt>
                  <dd className="mt-1.5">
                    <a
                      href={data.portfolioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm text-brand hover:underline"
                    >
                      {data.portfolioUrl.replace(/^https:\/\//, "")}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
