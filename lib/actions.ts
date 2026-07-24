"use server";

import crypto from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { alerts, apiKeys, emailOutbox, incidents, orgInvites, orgs, orgSettings, profiles } from "@/db/schema";
import { requireSession, assertProfileInOrg, assertPacketInOrg, assertIncidentInOrg, canManage } from "@/lib/authz";
import { takeSnapshot } from "@/lib/engine";
import { resetDemo } from "@/lib/demo";
import { createPacketFromIncident, sealAndShare, revokeShareLink, updatePacket } from "@/lib/packets";
import { hashToken } from "@/lib/evidence";

async function ensureManage() {
  const s = await requireSession();
  if (!canManage(s.role)) throw new Error("insufficient permissions");
  return s;
}

// --- Snapshots / incidents ------------------------------------------------
export async function snapshotNow(profileId: string) {
  const s = await requireSession();
  const prof = await assertProfileInOrg(profileId, s.orgId);
  if (!prof) throw new Error("profile not found");
  const res = await takeSnapshot({ profileId, kind: "manual", trigger: "manual", requestedBy: s.userId });
  revalidatePath(`/app/profiles/${profileId}`);
  revalidatePath("/app");
  return res;
}

export async function simulateIncident(profileId: string, incident: "review_attack" | "suspension") {
  const s = await requireSession();
  const prof = await assertProfileInOrg(profileId, s.orgId);
  if (!prof) throw new Error("profile not found");
  const res = await takeSnapshot({
    profileId,
    kind: "pre-change",
    trigger: "simulate",
    requestedBy: s.userId,
    forceIncident: incident,
  });
  if (incident === "suspension") {
    await db.update(profiles).set({ status: "suspended" }).where(eq(profiles.id, profileId));
  }
  revalidatePath(`/app/profiles/${profileId}`);
  revalidatePath("/app/alerts");
  revalidatePath("/app");
  return res;
}

export async function resetDemoAction() {
  const s = await requireSession();
  await resetDemo(s.userId);
  revalidatePath("/app", "layout");
  redirect("/app");
}

export async function markAllAlertsRead() {
  const s = await requireSession();
  await db.update(alerts).set({ readAt: new Date() }).where(and(eq(alerts.orgId, s.orgId), sql`${alerts.readAt} is null`));
  revalidatePath("/app/alerts");
  revalidatePath("/app", "layout");
}

// --- Packets --------------------------------------------------------------
export async function buildPacketFromIncident(incidentId: string) {
  const s = await requireSession();
  const inc = await assertIncidentInOrg(incidentId, s.orgId);
  if (!inc) throw new Error("incident not found");
  const packet = await createPacketFromIncident(s.orgId, incidentId, s.userId);
  revalidatePath("/app/packets");
  redirect(`/app/packets/${packet.id}`);
}

export async function savePacket(packetId: string, formData: FormData) {
  const s = await requireSession();
  const p = await assertPacketInOrg(packetId, s.orgId);
  if (!p) throw new Error("packet not found");
  await updatePacket(s.orgId, packetId, {
    title: String(formData.get("title") ?? p.title),
    coverLetter: String(formData.get("coverLetter") ?? p.coverLetter),
  });
  revalidatePath(`/app/packets/${packetId}`);
}

export async function sealAndShareAction(packetId: string) {
  const s = await requireSession();
  const p = await assertPacketInOrg(packetId, s.orgId);
  if (!p) throw new Error("packet not found");
  const { token } = await sealAndShare(s.orgId, packetId, s.userId);
  revalidatePath(`/app/packets/${packetId}`);
  return { token };
}

export async function revokeShareAction(shareLinkId: string, packetId: string) {
  const s = await requireSession();
  await revokeShareLink(s.orgId, shareLinkId);
  revalidatePath(`/app/packets/${packetId}`);
}

// --- Settings / billing / team / api --------------------------------------
export async function updateOrgSettings(formData: FormData) {
  const s = await ensureManage();
  const timezone = String(formData.get("timezone") ?? "America/New_York");
  const schedulePreset = String(formData.get("schedulePreset") ?? "daily");
  const defaultRetentionDays = Number(formData.get("defaultRetentionDays") ?? 365);
  const emailDeliveryMode = String(formData.get("emailDeliveryMode") ?? "outbox");
  await db
    .insert(orgSettings)
    .values({ orgId: s.orgId, timezone, schedulePreset, defaultRetentionDays, emailDeliveryMode })
    .onConflictDoUpdate({
      target: orgSettings.orgId,
      set: { timezone, schedulePreset, defaultRetentionDays, emailDeliveryMode },
    });
  revalidatePath("/app/settings");
}

export async function changePlan(plan: string) {
  const s = await ensureManage();
  if (!["free", "pro", "agency"].includes(plan)) throw new Error("invalid plan");
  await db.update(orgs).set({ plan }).where(eq(orgs.id, s.orgId));
  revalidatePath("/app/settings/billing");
  revalidatePath("/app", "layout");
}

export async function createApiKey(label: string) {
  const s = await ensureManage();
  const raw = `gmbv_${crypto.randomBytes(24).toString("base64url")}`;
  const prefix = raw.slice(0, 14);
  const hashedKey = hashToken(raw);
  await db.insert(apiKeys).values({ orgId: s.orgId, hashedKey, prefix, label: label || "API key", createdBy: s.userId });
  revalidatePath("/app/settings/api");
  return { key: raw, prefix };
}

export async function revokeApiKey(id: string) {
  const s = await ensureManage();
  await db.update(apiKeys).set({ revokedAt: new Date() }).where(and(eq(apiKeys.id, id), eq(apiKeys.orgId, s.orgId)));
  revalidatePath("/app/settings/api");
}

export async function inviteMember(formData: FormData) {
  const s = await ensureManage();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "viewer");
  if (!email) return;
  const token = crypto.randomBytes(18).toString("base64url");
  const tokenHash = hashToken(token);
  await db.insert(orgInvites).values({
    orgId: s.orgId,
    emailNormalized: email,
    role,
    tokenHash,
    createdBy: s.userId,
    expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
  });
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  await db.insert(emailOutbox).values({
    orgId: s.orgId,
    to: email,
    subject: `You've been invited to ${s.name}'s GMBVault workspace`,
    body: `Accept your invite: ${appUrl}/invite/${token}`,
    status: "noop",
    dedupeKey: `invite:${tokenHash}`,
  });
  revalidatePath("/app/settings/team");
}

export async function resolveIncident(incidentId: string) {
  const s = await requireSession();
  const inc = await assertIncidentInOrg(incidentId, s.orgId);
  if (!inc) throw new Error("incident not found");
  await db.update(incidents).set({ status: "resolved", resolvedAt: new Date() }).where(eq(incidents.id, incidentId));
  revalidatePath(`/app/incidents/${incidentId}`);
  revalidatePath("/app");
}
