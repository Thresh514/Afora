import { NextResponse } from "next/server";
import { submitCareerApplication } from "@/lib/server/services/careers";
import { publicError } from "@/lib/server/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    await submitCareerApplication(form);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const failure = publicError(error);
    return NextResponse.json({ error: failure.message }, { status: failure.status });
  }
}
