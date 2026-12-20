import { getGroup, getMyGroupMembership } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import { useUser } from "@/lib/auth-client";
import { useState } from "react";
import { Eye, EyeOff, Copy } from "lucide-react";
import { toast } from "sonner";
import { Organization } from "@/types/types";
import ImageSearchDialog from "./ImageSearchDialog";

interface OrgHeaderProps {
  id: string;
}

const OrgHeader = ({ id }: OrgHeaderProps) => {
  const { user } = useUser();
  const [showAccessCode, setShowAccessCode] = useState(false);

  const [org, loading, error] = useWorkspaceQuery(`group:${id}`, () => getGroup(id));

  const userEmail = user?.email;
  const [data] = useWorkspaceQuery(userEmail ? `membership:${id}:${userEmail}` : null, () =>
    getMyGroupMembership(id)
  );

  const userOrgData = data;

  // Get orgData before any early returns
  const orgData = org as Organization;

  // Early returns after all hooks
  if (loading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>Error: {error.message}</div>;
  }

  if (!org || !orgData) {
    return <div>No group found</div>;
  }

  return (
    <div className="overflow-x-hidden">
      {/* Hero Section with Background Image */}
      <div className="relative w-full h-80 rounded-lg overflow-hidden">
        {/* Background Image */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url(${orgData.backgroundImage})`,
          }}
        />

        {/* Content Container */}
        <div className="relative h-full flex flex-col justify-between p-6">
          {/* Top Section */}
          <div className="flex justify-end items-start">
            {/* Project Onboarding（已禁用，原引用自 ProjOnboarding.tsx） */}
            {/* 
                         {user &&
                             orgData &&
                             orgData.admins &&
                             !orgData.admins.includes(userId) && (
                                 <div className="backdrop-blur-md bg-card/90 rounded-xl p-3">
                                     <ProjOnboarding orgId={id} />
                                 </div>
                             )}
                        */}

            {userOrgData?.role === "admin" && (
              <div className="relative">
                <ImageSearchDialog orgId={id} />
              </div>
            )}
          </div>

          {/* Bottom Section */}
          <div className="flex justify-between items-end">
            {/* Organization Title */}
            <div className="flex">
              <div className="backdrop-blur-md bg-card/85 rounded-xl p-4 inline-block">
                <h1
                  title={orgData.title}
                  className="font-app-display text-5xl text-foreground mb-2 truncate"
                >
                  {orgData.title.slice(0, 60).trim() + (orgData.title.length > 60 ? "..." : "")}
                </h1>
                {orgData.description && (
                  <p
                    title={orgData.description}
                    className="text-foreground text-lg max-w-2xl tracking-wide pl-2 truncate"
                  >
                    {orgData.description}
                  </p>
                )}
              </div>
            </div>

            {/* Access Code Card */}
            {userOrgData && userOrgData.role === "admin" && (
              <div className="backdrop-blur-md bg-card/85 rounded-xl p-4 ">
                <div className="text-sm font-medium text-muted-foreground mb-1">Access Code</div>
                <div className="flex items-center gap-2">
                  <code className="text-sm  font-semibold text-foreground bg-muted px-2 py-1 rounded select-all">
                    {showAccessCode ? userOrgData.orgId : "••••••••••••••••••••"}
                  </code>
                  <button
                    type="button"
                    className="focus:outline-none"
                    onClick={() => setShowAccessCode((v) => !v)}
                    title={showAccessCode ? "Hide" : "Show"}
                  >
                    {showAccessCode ? (
                      <EyeOff className="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors" />
                    ) : (
                      <Eye className="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors" />
                    )}
                  </button>
                  <Copy
                    className="w-5 h-5 cursor-pointer text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => {
                      navigator.clipboard.writeText(userOrgData.orgId);
                      toast.success("Access code copied to clipboard!");
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrgHeader;
