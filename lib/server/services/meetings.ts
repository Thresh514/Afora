import "server-only";
import { and, eq, isNull, isNotNull, or } from "drizzle-orm";
import { z } from "zod";
import { getNeonDb } from "@/lib/neon/db";
import {
  groupMeetings,
  groups,
  groupMemberships,
  teamAssignments,
  teams,
  meetingCheckIns,
  notifications,
  users,
} from "@/database/postgres/drizzle-schema";
import { requireGroup, requireUser } from "../authorization";
import { perform } from "./shared";
import { isOccurrence, type MeetingInput } from "@/lib/meetings";
import { ServiceError } from "../errors";

const inputSchema = z.object({
  teamId: z.uuid().nullable(),
  title: z.string().trim().min(1).max(160),
  startsAt: z.iso.datetime(),
  durationMinutes: z.number().int().min(1).max(1440),
  recurrence: z.enum(["once", "daily", "weekly"]),
  prompts: z
    .array(
      z.object({ label: z.string().trim().min(1).max(120), count: z.number().int().min(1).max(10) })
    )
    .max(10),
});

type Transaction = Parameters<Parameters<ReturnType<typeof getNeonDb>["transaction"]>[0]>[0];
type MeetingRow = typeof groupMeetings.$inferSelect;

async function listMeetings(userId: string, groupId?: string, manage = false) {
  return getNeonDb()
    .select({ meeting: groupMeetings, groupTitle: groups.title, teamTitle: teams.title })
    .from(groupMeetings)
    .innerJoin(groups, eq(groups.id, groupMeetings.groupId))
    .innerJoin(
      groupMemberships,
      and(eq(groupMemberships.groupId, groups.id), eq(groupMemberships.userId, userId))
    )
    .leftJoin(teams, eq(teams.id, groupMeetings.teamId))
    .leftJoin(
      teamAssignments,
      and(
        eq(teamAssignments.teamId, groupMeetings.teamId),
        eq(teamAssignments.membershipId, groupMemberships.id)
      )
    )
    .where(
      and(
        groupId ? eq(groupMeetings.groupId, groupId) : undefined,
        or(
          isNull(groupMeetings.teamId),
          isNotNull(teamAssignments.teamId),
          manage ? eq(groupMemberships.role, "admin") : undefined
        )
      )
    )
    .orderBy(groupMeetings.startsAt)
    .then((rows) =>
      rows.map(({ meeting, groupTitle, teamTitle }) => ({ ...meeting, groupTitle, teamTitle }))
    );
}

export async function getMyMeetings() {
  const actor = await requireUser();
  return listMeetings(actor.id);
}

export async function getGroupMeetings(groupId: string) {
  const access = await requireGroup(groupId);
  return listMeetings(access.user.id, access.group.id, access.membership.role === "admin");
}

async function audience(tx: Transaction, meeting: MeetingRow) {
  const query = tx.select({ userId: groupMemberships.userId }).from(groupMemberships);
  const members = meeting.teamId
    ? await query
        .innerJoin(
          teamAssignments,
          and(
            eq(teamAssignments.membershipId, groupMemberships.id),
            eq(teamAssignments.teamId, meeting.teamId)
          )
        )
        .where(eq(groupMemberships.groupId, meeting.groupId))
    : await query.where(eq(groupMemberships.groupId, meeting.groupId));
  return new Set(members.map((member) => member.userId));
}

async function describeMeeting(tx: Transaction, meeting: MeetingRow, groupTitle: string) {
  const team = meeting.teamId
    ? await tx.query.teams.findFirst({
        where: eq(teams.id, meeting.teamId),
        columns: { title: true },
      })
    : null;
  return `${groupTitle}${team ? ` · ${team.title}` : ""}: ${meeting.title}`;
}

async function meetingNotifications(
  tx: Transaction,
  meeting: MeetingRow,
  groupTitle: string,
  previous?: MeetingRow,
  deleted = false
) {
  const current = await audience(tx, meeting);
  const moved = previous && previous.teamId !== meeting.teamId;
  const old = moved ? await audience(tx, previous) : new Set<string>();
  const description = await describeMeeting(tx, meeting, groupTitle);
  const oldDescription =
    previous && old.size ? await describeMeeting(tx, previous, groupTitle) : description;
  const kind = meeting.teamId ? "Team" : "Group";
  const values = [...new Set([...current, ...old])].map((userId) => {
    const removed = deleted || !current.has(userId);
    const scheduled = !previous || (moved && !old.has(userId));
    return {
      userId,
      type: "meeting",
      title: `${kind} meeting ${removed ? "canceled" : scheduled ? "scheduled" : "updated"}`,
      description: removed && !deleted ? oldDescription : description,
      link: "/calendar",
    };
  });
  if (values.length) await tx.insert(notifications).values(values);
}

export async function saveMeeting(groupId: string, id: string | null, input: MeetingInput) {
  return perform(async () => {
    const access = await requireGroup(groupId, true);
    const parsed = inputSchema.parse(input);
    await getNeonDb().transaction(async (tx) => {
      if (parsed.teamId) {
        const team = await tx.query.teams.findFirst({
          where: and(eq(teams.id, parsed.teamId), eq(teams.groupId, access.group.id)),
        });
        if (!team) throw new ServiceError("Select a team in this group", 400);
      }
      const where = id
        ? and(eq(groupMeetings.id, z.uuid().parse(id)), eq(groupMeetings.groupId, access.group.id))
        : undefined;
      const [previous] = id ? await tx.select().from(groupMeetings).where(where).for("update") : [];
      if (id && !previous) throw new ServiceError("Meeting not found", 404);
      if (previous && Boolean(previous.teamId) !== Boolean(parsed.teamId)) {
        throw new ServiceError("Meeting type cannot be changed after creation", 400);
      }
      const [meeting] = previous
        ? await tx
            .update(groupMeetings)
            .set({
              ...parsed,
              scopeVersion: previous.scopeVersion + Number(previous.teamId !== parsed.teamId),
            })
            .where(where)
            .returning()
        : await tx
            .insert(groupMeetings)
            .values({ ...parsed, groupId: access.group.id })
            .returning();
      await meetingNotifications(tx, meeting, access.group.title, previous);
    });
    return {};
  });
}

export async function deleteMeeting(groupId: string, id: string) {
  return perform(async () => {
    const access = await requireGroup(groupId, true);
    await getNeonDb().transaction(async (tx) => {
      const [meeting] = await tx
        .delete(groupMeetings)
        .where(
          and(eq(groupMeetings.id, z.uuid().parse(id)), eq(groupMeetings.groupId, access.group.id))
        )
        .returning();
      if (!meeting) throw new ServiceError("Meeting not found", 404);
      await meetingNotifications(tx, meeting, access.group.title, undefined, true);
    });
    return {};
  });
}

async function authorizeOccurrence(
  db: Transaction | ReturnType<typeof getNeonDb>,
  userId: string,
  meeting: MeetingRow,
  occurrence: string,
  scopeVersion: number
) {
  const [membership] = await db
    .select({ id: groupMemberships.id })
    .from(groupMemberships)
    .leftJoin(
      teamAssignments,
      and(
        eq(teamAssignments.membershipId, groupMemberships.id),
        meeting.teamId ? eq(teamAssignments.teamId, meeting.teamId) : undefined
      )
    )
    .where(
      and(
        eq(groupMemberships.groupId, meeting.groupId),
        eq(groupMemberships.userId, userId),
        meeting.teamId ? isNotNull(teamAssignments.teamId) : undefined
      )
    )
    .limit(1);
  if (!membership) throw new ServiceError("You do not have access to this meeting", 403);
  if (meeting.scopeVersion !== scopeVersion)
    throw new ServiceError("Meeting audience has changed. Reopen the meeting.", 409);
  if (!isOccurrence(meeting, z.iso.datetime().parse(occurrence)))
    throw new ServiceError("Invalid meeting occurrence", 400);
}

export async function getMeetingCheckIns(id: string, occurrence: string, scopeVersion: number) {
  const actor = await requireUser();
  const db = getNeonDb();
  const [meeting] = await db
    .select()
    .from(groupMeetings)
    .where(eq(groupMeetings.id, z.uuid().parse(id)));
  if (!meeting) throw new ServiceError("Meeting not found", 404);
  await authorizeOccurrence(db, actor.id, meeting, occurrence, scopeVersion);
  const entries = await db
    .select({ userId: users.id, name: users.displayName, answers: meetingCheckIns.answers })
    .from(meetingCheckIns)
    .innerJoin(users, eq(users.id, meetingCheckIns.userId))
    .innerJoin(
      groupMemberships,
      and(eq(groupMemberships.userId, users.id), eq(groupMemberships.groupId, meeting.groupId))
    )
    .innerJoin(
      groupMeetings,
      and(
        eq(groupMeetings.id, meetingCheckIns.meetingId),
        eq(groupMeetings.scopeVersion, meetingCheckIns.scopeVersion)
      )
    )
    .leftJoin(
      teamAssignments,
      and(
        eq(teamAssignments.membershipId, groupMemberships.id),
        eq(teamAssignments.teamId, groupMeetings.teamId)
      )
    )
    .where(
      and(
        eq(meetingCheckIns.meetingId, id),
        eq(meetingCheckIns.occurrence, occurrence),
        eq(meetingCheckIns.scopeVersion, scopeVersion),
        or(isNull(groupMeetings.teamId), isNotNull(teamAssignments.teamId))
      )
    );
  return { entries, userId: actor.id };
}

export async function saveMeetingCheckIn(
  id: string,
  occurrence: string,
  scopeVersion: number,
  answers: string[][]
) {
  return perform(async () => {
    const actor = await requireUser();
    await getNeonDb().transaction(async (tx) => {
      const [meeting] = await tx
        .select()
        .from(groupMeetings)
        .where(eq(groupMeetings.id, z.uuid().parse(id)))
        .for("update");
      if (!meeting) throw new ServiceError("Meeting not found", 404);
      await authorizeOccurrence(tx, actor.id, meeting, occurrence, scopeVersion);
      if (Date.parse(occurrence) <= Date.now()) throw new Error("Check-in has closed");
      if (!meeting.prompts.length || answers.length !== meeting.prompts.length)
        throw new Error("Check-in questions have changed");
      const values = meeting.prompts.map((prompt, index) => ({
        label: prompt.label,
        values: z
          .array(z.string().trim().min(1).max(2000))
          .length(prompt.count)
          .parse(answers[index]),
      }));
      await tx
        .insert(meetingCheckIns)
        .values({
          meetingId: id,
          userId: actor.id,
          occurrence,
          scopeVersion,
          answers: values,
        })
        .onConflictDoUpdate({
          target: [
            meetingCheckIns.meetingId,
            meetingCheckIns.userId,
            meetingCheckIns.occurrence,
            meetingCheckIns.scopeVersion,
          ],
          set: { answers: values },
        });
    });
    return {};
  });
}
