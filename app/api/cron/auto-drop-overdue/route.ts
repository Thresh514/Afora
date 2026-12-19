import { NextRequest, NextResponse } from "next/server";
import { runAutoDropOverdueTasks, runDeadlineReminders } from "@/lib/server/services/jobs";
export const runtime = "nodejs";
export const maxDuration = 60;
async function run(request: NextRequest) {
  const expected = process.env.CRON_SECRET;
  if (!expected || request.headers.get("authorization") !== `Bearer ${expected}`)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const reminders = await runDeadlineReminders();
    const dropped = await runAutoDropOverdueTasks("cron-job");
    return NextResponse.json({ ...dropped, remindersChecked: reminders.remindersChecked });
  } catch (error) {
    console.error("Cron failed", error);
    return NextResponse.json({ success: false, error: "Cron failed" }, { status: 500 });
  }
}
export const GET = run;
export const POST = run;
