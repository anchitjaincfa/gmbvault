import { getSession } from "@/lib/auth/session";
import { assertProfileInOrg } from "@/lib/authz";
import { takeSnapshot } from "@/lib/engine";

export const dynamic = "force-dynamic";

// POST /api/snapshot/run — on-demand snapshot for a single profile, triggered
// from the app UI. Body: { profileId: string }.
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return new Response("unauthorized", { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const profileId = body?.profileId as string | undefined;
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!profileId || !UUID_RE.test(profileId)) {
    return Response.json({ error: "A valid profileId (uuid) is required" }, { status: 400 });
  }

  const profile = await assertProfileInOrg(profileId, session.orgId);
  if (!profile) {
    return new Response("not found", { status: 404 });
  }

  const result = await takeSnapshot({
    profileId,
    kind: "manual",
    trigger: "manual",
    requestedBy: session.userId,
  });

  return Response.json(result);
}
