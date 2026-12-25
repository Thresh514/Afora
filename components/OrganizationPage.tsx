"use client";

import { getGroup, getMyGroupMembership, getGroupTeams } from "@/lib/client-queries";
import { useWorkspaceQuery } from "@/hooks/useWorkspaceQuery";
import React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import MemberList from "./MemberList";
import { Organization } from "@/types/types";
import { useUser } from "@/lib/auth-client";
import ProjTab from "./ProjTab";
// import GroupMeetings from "./GroupMeetings";
import OrgHeader from "./OrgHeader";

const OrganizationPage = ({ id }: { id: string }) => {
  const { user } = useUser();

  const [org, loading, error] = useWorkspaceQuery(`group:${id}`, () => getGroup(id));
  // Load teams accessible within this group.
  const [projectsData] = useWorkspaceQuery(`teams:${id}`, () => getGroupTeams(id));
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

  if (!org) {
    return <div>No group found</div>;
  }

  if (!orgData) {
    return <div>No group found</div>;
  }

  if (userOrgData?.role === "member") {
    return (
      <div className="overflow-x-hidden p-4 space-y-6">
        {/* Header Section */}
        <OrgHeader id={id} />

        {/* <GroupMeetings groupId={orgData.id || id} admin={false} teams={projectsData} /> */}
        {/* Projects Section */}
        <div className="w-full">
          {user && user.email && userOrgData && (
            <ProjTab userRole={userOrgData.role} userId={user.email} orgId={id} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-x-hidden p-4">
      {/* Header Section */}
      <OrgHeader id={id} />

      {/* Tabs Section */}
      <Tabs defaultValue="projects" className="mt-6 w-full">
        <TabsList className="grid min-h-10 w-full grid-cols-2 rounded-lg bg-muted p-1 text-muted-foreground">
          <TabsTrigger
            value="projects"
            className="flex w-full items-center justify-center rounded-md data-[state=active]:bg-background data-[state=active]:text-foreground"
          >
            Teams
          </TabsTrigger>
          <TabsTrigger
            value="members"
            className="flex w-full items-center justify-center rounded-md data-[state=active]:bg-background data-[state=active]:text-foreground"
          >
            Members
          </TabsTrigger>
          {/* <TabsTrigger value="meetings">Meetings</TabsTrigger> */}
        </TabsList>
        <TabsContent value="projects" className="mt-4">
          {user && user.email && userOrgData && (
            <ProjTab userRole={userOrgData.role} userId={user.email} orgId={id} />
          )}
        </TabsContent>
        {/* <TabsContent value="meetings" className="mt-4">
          <GroupMeetings
            groupId={orgData.id || id}
            admin={userOrgData?.role === "admin"}
            teams={projectsData}
          />
        </TabsContent> */}
        <TabsContent value="members" className="mt-4">
          {orgData && userOrgData && (
            <MemberList
              userRole={userOrgData.role}
              admins={orgData.admins}
              members={orgData.members}
              orgId={id}
              projectsData={projectsData}
              currentUserEmail={userEmail}
            />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default OrganizationPage;
