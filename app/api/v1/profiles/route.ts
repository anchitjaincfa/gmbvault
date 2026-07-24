import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { apiKeys, profiles } from "@/db/schema";
import { hashToken } from "@/lib/evidence";

export const dynamic = "force-dynamic";

// GET /api/v1/profiles — read-only public API, authenticated via a
// GMBVault API key ("Authorization: Bearer gmbv_...").
export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization") ?? "";
  const [scheme, token] = authHeader.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    return Response.json({ error: "Missing or malformed Authorization header. Expected: Bearer gmbv_..." }, { status: 401 });
  }

  const hashedKey = hashToken(token);
  const [apiKey] = await db
    .select()
    .from(apiKeys)
    .where(and(eq(apiKeys.hashedKey, hashedKey), isNull(apiKeys.revokedAt)))
    .limit(1);

  if (!apiKey) {
    return Response.json({ error: "Invalid or revoked API key." }, { status: 401 });
  }
  if (apiKey.expiresAt && new Date(apiKey.expiresAt) < new Date()) {
    return Response.json({ error: "API key has expired." }, { status: 401 });
  }

  await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, apiKey.id));

  const rows = await db
    .select({
      id: profiles.id,
      name: profiles.name,
      primaryCategory: profiles.primaryCategory,
      status: profiles.status,
      externalLocationId: profiles.externalLocationId,
      address: profiles.address,
    })
    .from(profiles)
    .where(eq(profiles.orgId, apiKey.orgId))
    .orderBy(profiles.name);

  return Response.json({ profiles: rows });
}
