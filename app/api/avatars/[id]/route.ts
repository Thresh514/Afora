import { getSharedUserIds } from "@/lib/server/data/users";
import { getUserMemberships } from "@/lib/server/data/groups";
import { findUserById, uuidPattern } from "@/lib/server/data/workspace";
import { requireUser } from "@/lib/server/authorization";
import { publicError, ServiceError } from "@/lib/server/errors";

export const runtime = "nodejs";

const remoteAvatarHosts = (hostname: string) =>
  hostname === "img.clerk.com" ||
  hostname === "googleusercontent.com" ||
  hostname.endsWith(".googleusercontent.com");

async function canViewAvatar(actorId: string, targetId: string) {
  if (actorId === targetId) return true;
  const memberships = await getUserMemberships(actorId);
  const shared = await getSharedUserIds(memberships.map((membership) => membership.groupId));
  return shared.some((user) => user.id === targetId);
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireUser();
    const { id } = await params;
    if (!uuidPattern.test(id)) throw new ServiceError("Not found", 404);
    if (!(await canViewAvatar(actor.id, id))) throw new ServiceError("Not found", 404);

    const user = await findUserById(id);
    if (!user) throw new ServiceError("Not found", 404);
    if (user.avatarObjectId)
      return Response.redirect(new URL(`/api/files/${user.avatarObjectId}`, _request.url), 302);
    if (!user.avatarUrl) throw new ServiceError("Not found", 404);

    let remote: URL;
    try {
      remote = new URL(user.avatarUrl);
    } catch {
      throw new ServiceError("Not found", 404);
    }
    if (remote.protocol !== "https:" || !remoteAvatarHosts(remote.hostname))
      throw new ServiceError("Not found", 404);

    const upstream = await fetch(remote, {
      headers: { Accept: "image/*" },
      redirect: "follow",
      cache: "no-store",
    });
    const contentType = upstream.headers.get("content-type") || "";
    if (!upstream.ok || !contentType.startsWith("image/"))
      throw new ServiceError("Not found", 404);

    const bytes = Buffer.from(await upstream.arrayBuffer());
    if (!bytes.length || bytes.length > 2_000_000) throw new ServiceError("Not found", 404);

    return new Response(bytes, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const failure = publicError(error);
    return new Response(failure.status === 401 ? "Unauthorized" : "Not found", {
      status: failure.status === 401 ? 401 : failure.status === 404 ? 404 : failure.status,
    });
  }
}
