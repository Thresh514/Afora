"use client";

import { getMyGroups } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { Plus, Search } from "lucide-react";
import React, { useState } from "react";
import { useUser } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import HomePageCard from "./HomePageCard";
import LoadingSpinner from "./LoadingSpinner";
import NewOrgButton from "./NewOrgButton";
import JoinOrgButton from "./JoinOrgButton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import WorkspaceLogo from "./WorkspaceLogo";

function SignedInLanding() {
  const router = useRouter();
  const { user } = useUser();
  const email = user?.email || "";
  const [groupRows, orgsLoading, orgsError] = useWorkspaceQuery(
    email ? `my-groups:${email}` : null,
    getMyGroups
  );
  const orgs = groupRows || [];

  const [isNewOrgOpen, setIsNewOrgOpen] = useState(false);
  const [isJoinOrgOpen, setIsJoinOrgOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState("");

  // Get greeting based on time of day
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 6) return "Good night";
    if (hour < 12) return "Good morning";
    if (hour < 14) return "Good afternoon";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  if (!user || orgsLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  if (orgsError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-6 py-4 text-destructive">
          Failed to load groups. Please try again later.
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-[90rem] mx-auto px-3">
      {/* Nido Scout-style Banner */}
      <div className="relative pt-8 pb-12">
        <div className="w-full">
          <div className="rounded-xl border border-border bg-card/80 p-6 md:p-8">
            <div className="flex flex-col gap-6">
              <div>
                <h2 className="text-xl text-muted-foreground mb-1">
                  {getGreeting()}, {user.name.split(/\s+/)[0] || user.email}
                </h2>
                <p className="text-muted-foreground text-sm">
                  {orgs.length > 0
                    ? `You've joined ${orgs.length} group${orgs.length > 1 ? "s" : ""}`
                    : "Start by creating or joining a group"}
                </p>
              </div>
              <div>
                <h3 className="font-app-display text-2xl text-foreground mb-4">
                  Search your tasks
                </h3>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Search tasks by keyword..."
                      value={searchKeyword}
                      onChange={(e) => setSearchKeyword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          router.push(`/my-tasks?q=${encodeURIComponent(searchKeyword.trim())}`);
                        }
                      }}
                      className="pl-10 bg-card border-border"
                    />
                  </div>
                  <Button
                    onClick={() =>
                      router.push(`/my-tasks?q=${encodeURIComponent(searchKeyword.trim())}`)
                    }
                    className="shrink-0"
                  >
                    Search
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="w-full pb-12">
        <div className="flex justify-between items-center mb-8">
          <h2 className="font-app-display text-2xl text-foreground">My Groups</h2>

          {/* Organization Actions */}
          <div className="relative">
            <NewOrgButton isOpen={isNewOrgOpen} setIsOpen={setIsNewOrgOpen} />
            <JoinOrgButton isOpen={isJoinOrgOpen} setIsOpen={setIsJoinOrgOpen} />
            <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-brand transition-all duration-300 hover:bg-accent">
                  <Plus className="w-5 h-5" />
                  <span>New Group</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem>
                  <Button
                    className="w-full"
                    onClick={() => {
                      setIsNewOrgOpen(true);
                      setDropdownOpen(false);
                    }}
                  >
                    Create Group
                  </Button>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Button
                    className="w-full"
                    onClick={() => {
                      setIsJoinOrgOpen(true);
                      setDropdownOpen(false);
                    }}
                  >
                    Join Group
                  </Button>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {orgs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {orgs
              .filter((org) => org && org.orgId && typeof org.orgId === "string")
              .map((org) => (
                <React.Fragment key={org.orgId}>
                  <HomePageCard org={org} />
                </React.Fragment>
              ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-border/70 bg-card/60 px-4 py-16 backdrop-blur-sm">
            <WorkspaceLogo width={96} height={96} className="mb-6 opacity-80" />
            <h2 className="font-app-display text-2xl text-foreground mb-3">
              Create Your First Group
            </h2>
            <p className="text-muted-foreground mb-8 text-center max-w-md">
              Create a group, invite team members, and start your collaboration journey
            </p>
            <button
              className="flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-primary-foreground transition-all duration-300 hover:bg-primary/90"
              onClick={() => setIsNewOrgOpen(true)}
            >
              <Plus className="w-5 h-5" />
              <span>New Group</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default SignedInLanding;
