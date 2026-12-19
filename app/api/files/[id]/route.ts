import { NextResponse } from "next/server";
import { getFileDownload } from "@/lib/server/services/files";
import { publicError } from "@/lib/server/errors";
export const runtime = "nodejs";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    return NextResponse.redirect(await getFileDownload(id), {
      status: 302,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    const failure = publicError(error);
    return new Response(failure.status === 404 ? "Not found" : "Unauthorized or unavailable", {
      status: failure.status === 404 ? 404 : failure.status === 401 ? 401 : 403,
    });
  }
}
