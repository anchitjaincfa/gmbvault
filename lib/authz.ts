import "server-only";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles, packets, incidents } from "@/db/schema";
import { getSession, type SessionPayload } from "@/lib/auth/session";

/** Require a logged-in session or redirect to /login. */
export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function currentOrgId(): Promise<string> {
  const s = await requireSession();
  return s.orgId;
}

/** Load a profile only if it belongs to the caller's org. Never trust a bare id. */
export async function assertProfileInOrg(profileId: string, orgId: string) {
  const rows = await db
    .select()
    .from(profiles)
    .where(and(eq(profiles.id, profileId), eq(profiles.orgId, orgId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function assertPacketInOrg(packetId: string, orgId: string) {
  const rows = await db
    .select()
    .from(packets)
    .where(and(eq(packets.id, packetId), eq(packets.orgId, orgId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function assertIncidentInOrg(incidentId: string, orgId: string) {
  const rows = await db
    .select()
    .from(incidents)
    .where(and(eq(incidents.id, incidentId), eq(incidents.orgId, orgId)))
    .limit(1);
  return rows[0] ?? null;
}

export function canManage(role: string): boolean {
  return role === "owner" || role === "admin";
}
