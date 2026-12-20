import { NextResponse } from "next/server";
import { getServedFile } from "@/lib/server/services/files";
import { publicError } from "@/lib/server/errors";
export const runtime = "nodejs";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const file = await getServedFile(id);
    if (file.kind === "image") {
      return new Response(file.bytes, {
        headers: {
          "Content-Type": file.contentType,
          "Cache-Control": "private, max-age=86400, stale-while-revalidate=604800",
          ETag: `"${file.sha256}"`,
          "X-Content-Type-Options": "nosniff",
          Vary: "Cookie",
        },
      });
    }
    return NextResponse.redirect(file.url, {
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
