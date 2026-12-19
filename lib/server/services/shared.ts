import "server-only";
import { normalizeEmail, groupPeople, getStageDtos } from "@/lib/server/data/workspace";

export const uniqueEmails = (emails: string[]) => [
  ...new Set(emails.map(normalizeEmail).filter(Boolean)),
];

import { publicError } from "../errors";

export async function perform<T extends object>(
  operation: () => Promise<T>
): Promise<
  | ({ success: true; message?: string } & T)
  | ({ success: false; message: string; status?: number } & Partial<T>)
> {
  try {
    return { success: true, ...(await operation()) };
  } catch (error) {
    const failure = publicError(error);
    console.error("Afora service failed:", failure.message);
    return { success: false, ...failure } as {
      success: false;
      message: string;
      status: number;
    } & Partial<T>;
  }
}

export function nonempty(value: string, label: string) {
  const result = value.trim();
  if (!result) throw new Error(`${label} is required`);
  return result;
}

function deadline(value: string | undefined | null) {
  if (!value) return null;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    throw new Error("Invalid deadline");
  return value;
}

export function deadlines(soft: string, hard: string) {
  const s = deadline(soft),
    h = deadline(hard);
  if (s && h && s > h) throw new Error("Soft deadline must be on or before hard deadline");
  return { softDeadline: s, hardDeadline: h };
}

export function positivePoints(value: number) {
  if (!Number.isInteger(value) || value < 0)
    throw new Error("Points must be a nonnegative integer");
  return value;
}

export async function membersForEmails(groupId: string, emails: string[]) {
  const people = await groupPeople(groupId);
  const addresses = new Map(
    people.flatMap((p) => (p.user.email ? [[p.user.email, p] as const] : []))
  );
  return uniqueEmails(emails).map((email) => {
    const p = addresses.get(email);
    if (!p) throw new Error(`${email} is not a group member`);
    return p;
  });
}

export async function ensureUnlocked(teamId: string, stageId: string) {
  const list = await getStageDtos(teamId);
  const index = list.findIndex((s) => s.id === stageId);
  if (list.slice(0, Math.max(0, index)).some((stage) => stage.tasksCompleted < stage.totalTasks))
    throw new Error("Stage is locked");
}
