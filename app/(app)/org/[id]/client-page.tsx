"use client";

import { getMyGroupMembership } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import OrganizationPage from "@/components/OrganizationPage";
import { useAuth } from "@/lib/auth-client";
import { useRouter, useParams } from "next/navigation";
import React from "react";
import { useEffect } from "react";
import ProjOnboarding from "@/components/ProjOnboarding";
import { useUser } from "@/lib/auth-client";

function OrgPage() {
  const params = useParams();
  const { id } = params;

  const { isSignedIn, isLoaded } = useAuth();
  const router = useRouter();
  const { user } = useUser();
  const userEmail = user?.email;

  // Check if user has completed the onboarding survey
  const [userData] = useWorkspaceQuery(
    userEmail && id ? `membership:${id}:${userEmail}` : null,
    () => getMyGroupMembership(id as string)
  );
  const hasCompletedSurvey = Boolean(userData?.projOnboardingSurveyResponse?.length);

  useEffect(() => {
    // Redirect to login if the user is not authenticated
    if (isLoaded && !isSignedIn) {
      router.replace("/login");
    }
  }, [isLoaded, isSignedIn, router]);

  // Show onboarding if user hasn't completed the survey
  const shouldShowOnboarding = !hasCompletedSurvey && isSignedIn && userData !== undefined;

  return (
    <div className="flex flex-col h-full">
      {isSignedIn && (
        <>
          <OrganizationPage id={id as string} />
          {shouldShowOnboarding && (
            <ProjOnboarding
              orgId={id as string}
              projId=""
              onDismiss={() => {
                // No need to modify URL, just close the dialog
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
export default OrgPage;
