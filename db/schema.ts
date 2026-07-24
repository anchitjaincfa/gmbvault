import {
  pgSchema,
  uuid,
  text,
  integer,
  boolean,
  jsonb,
  numeric,
  timestamp,
  primaryKey,
  unique,
  index,
} from "drizzle-orm/pg-core";

// All GMBVault tables live in an isolated `gmbvault` schema so they never
// collide with anything in `public`. Functions/triggers live in `gmbvault_private`.
export const gmbv = pgSchema("gmbvault");

const now = () => timestamp("_", { withTimezone: true });

export const users = gmbv.table("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull(),
  emailNormalized: text("email_normalized").notNull().unique(),
  passwordHash: text("password_hash"),
  name: text("name").notNull(),
  sessionVersion: integer("session_version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orgs = gmbv.table("orgs", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  plan: text("plan").notNull().default("free"), // free | pro | agency
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const memberships = gmbv.table(
  "memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("owner"), // owner | admin | viewer
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("memberships_user_org_uq").on(t.userId, t.orgId)],
);

export const profiles = gmbv.table(
  "profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    externalLocationId: text("external_location_id").notNull(),
    name: text("name").notNull(),
    address: text("address").notNull(),
    phone: text("phone"),
    website: text("website"),
    primaryCategory: text("primary_category").notNull(),
    categories: jsonb("categories").notNull().default([]),
    status: text("status").notNull().default("active"), // active | suspended
    timezone: text("timezone").notNull().default("America/New_York"),
    schedulePreset: text("schedule_preset").notNull().default("daily"),
    scheduleCron: text("schedule_cron"),
    retentionDays: integer("retention_days").notNull().default(365),
    nextCaptureAt: timestamp("next_capture_at", { withTimezone: true }),
    notifyPrefs: jsonb("notify_prefs").notNull().default({ email: true, critical: true }),
    connectedAt: timestamp("connected_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("profiles_org_location_uq").on(t.orgId, t.externalLocationId),
    index("profiles_org_idx").on(t.orgId),
  ],
);

export const snapshots = gmbv.table(
  "snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
    sequence: integer("sequence").notNull(),
    schemaVersion: integer("schema_version").notNull().default(1),
    evidenceVersion: integer("evidence_version").notNull().default(1),
    kind: text("kind").notNull().default("scheduled"), // scheduled | manual | pre-change
    runId: uuid("run_id"),
    capturedStartedAt: timestamp("captured_started_at", { withTimezone: true }).notNull(),
    capturedFinishedAt: timestamp("captured_finished_at", { withTimezone: true }).notNull(),
    source: text("source").notNull().default("simulated"),
    connectorVersion: text("connector_version").notNull(),
    state: jsonb("state").notNull(),
    evidenceBody: jsonb("evidence_body").notNull(),
    rating: numeric("rating"),
    reviewCount: integer("review_count").notNull().default(0),
    photoCount: integer("photo_count").notNull().default(0),
    completeness: text("completeness").notNull().default("complete"), // complete | partial | failed
    contentHash: text("content_hash").notNull(),
    previousHash: text("previous_hash"),
    signature: text("signature").notNull(),
    signatureAlgorithm: text("signature_algorithm").notNull().default("HMAC-SHA256"),
    signingKeyId: text("signing_key_id").notNull(),
    takenAt: timestamp("taken_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("snapshots_profile_seq_uq").on(t.profileId, t.sequence),
    unique("snapshots_run_uq").on(t.runId),
    index("snapshots_profile_idx").on(t.profileId, t.sequence),
  ],
);

export const captureResults = gmbv.table(
  "capture_results",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    snapshotId: uuid("snapshot_id").notNull().references(() => snapshots.id, { onDelete: "cascade" }),
    resourceType: text("resource_type").notNull(),
    completeness: text("completeness").notNull(),
    itemCount: integer("item_count").notNull().default(0),
    pageCount: integer("page_count").notNull().default(1),
    rawDigest: text("raw_digest").notNull(),
    error: text("error"),
  },
  (t) => [unique("capture_results_snap_type_uq").on(t.snapshotId, t.resourceType)],
);

export const snapshotReviews = gmbv.table(
  "snapshot_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    snapshotId: uuid("snapshot_id").notNull().references(() => snapshots.id, { onDelete: "cascade" }),
    externalReviewId: text("external_review_id").notNull(),
    authorName: text("author_name").notNull(),
    rating: integer("rating").notNull(),
    text: text("text"),
    googleCreatedAt: timestamp("google_created_at", { withTimezone: true }),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("snapshot_reviews_snap_idx").on(t.snapshotId)],
);

export const changes = gmbv.table(
  "changes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    profileId: uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
    fromSnapshotId: uuid("from_snapshot_id"),
    toSnapshotId: uuid("to_snapshot_id").notNull(),
    entityType: text("entity_type").notNull(), // profile | review | photo | post | qna | hours | category
    externalEntityId: text("external_entity_id"),
    type: text("type").notNull(), // review_deleted | rating_dropped | suspended | hours_changed | category_removed | ...
    fieldPath: text("field_path"),
    before: jsonb("before"),
    after: jsonb("after"),
    severity: text("severity").notNull().default("info"), // info | warning | critical
    fingerprint: text("fingerprint").notNull(),
    detectedAt: timestamp("detected_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("changes_transition_fp_uq").on(t.fromSnapshotId, t.toSnapshotId, t.fingerprint),
    index("changes_profile_idx").on(t.profileId, t.detectedAt),
  ],
);

export const incidents = gmbv.table(
  "incidents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
    type: text("type").notNull(), // suspension | review_attack | data_change
    status: text("status").notNull().default("open"), // open | investigating | resolved
    title: text("title").notNull(),
    baselineSnapshotId: uuid("baseline_snapshot_id"),
    incidentSnapshotId: uuid("incident_snapshot_id"),
    detectedAt: timestamp("detected_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdBy: uuid("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("incidents_org_idx").on(t.orgId), index("incidents_profile_idx").on(t.profileId)],
);

export const alerts = gmbv.table(
  "alerts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    profileId: uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
    changeId: uuid("change_id"),
    incidentId: uuid("incident_id"),
    level: text("level").notNull().default("info"), // info | warning | critical
    message: text("message").notNull(),
    dedupeKey: text("dedupe_key").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    emailedAt: timestamp("emailed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("alerts_org_dedupe_uq").on(t.orgId, t.dedupeKey),
    index("alerts_org_idx").on(t.orgId, t.createdAt),
  ],
);

export const emailOutbox = gmbv.table(
  "email_outbox",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
    to: text("to").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    status: text("status").notNull().default("queued"), // queued | sent | noop | error
    dedupeKey: text("dedupe_key").notNull(),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }),
    lastError: text("last_error"),
    providerMessageId: text("provider_message_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (t) => [unique("email_outbox_org_dedupe_uq").on(t.orgId, t.dedupeKey)],
);

export const packets = gmbv.table("packets", {
  id: uuid("id").defaultRandom().primaryKey(),
  orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
  profileId: uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  incidentId: uuid("incident_id"),
  title: text("title").notNull(),
  coverLetter: text("cover_letter").notNull().default(""),
  status: text("status").notNull().default("draft"), // draft | sealed
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const packetSnapshots = gmbv.table(
  "packet_snapshots",
  {
    packetId: uuid("packet_id").notNull().references(() => packets.id, { onDelete: "cascade" }),
    snapshotId: uuid("snapshot_id").notNull().references(() => snapshots.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.packetId, t.snapshotId] })],
);

export const packetChanges = gmbv.table(
  "packet_changes",
  {
    packetId: uuid("packet_id").notNull().references(() => packets.id, { onDelete: "cascade" }),
    changeId: uuid("change_id").notNull().references(() => changes.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.packetId, t.changeId] })],
);

export const packetVersions = gmbv.table(
  "packet_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    packetId: uuid("packet_id").notNull().references(() => packets.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    manifest: jsonb("manifest").notNull(),
    contentHash: text("content_hash").notNull(),
    renderTemplateVersion: text("render_template_version").notNull().default("v1"),
    coverLetter: text("cover_letter").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("packet_versions_packet_version_uq").on(t.packetId, t.version)],
);

export const shareLinks = gmbv.table(
  "share_links",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    packetVersionId: uuid("packet_version_id").notNull().references(() => packetVersions.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    createdBy: uuid("created_by"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    lastViewedAt: timestamp("last_viewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
);

export const apiKeys = gmbv.table("api_keys", {
  id: uuid("id").defaultRandom().primaryKey(),
  orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
  hashedKey: text("hashed_key").notNull().unique(),
  prefix: text("prefix").notNull().unique(),
  label: text("label").notNull(),
  scopes: jsonb("scopes").notNull().default(["read"]),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

export const orgInvites = gmbv.table("org_invites", {
  id: uuid("id").defaultRandom().primaryKey(),
  orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
  emailNormalized: text("email_normalized").notNull(),
  role: text("role").notNull().default("viewer"),
  tokenHash: text("token_hash").notNull().unique(),
  createdBy: uuid("created_by"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orgSettings = gmbv.table("org_settings", {
  orgId: uuid("org_id").primaryKey().references(() => orgs.id, { onDelete: "cascade" }),
  timezone: text("timezone").notNull().default("America/New_York"),
  schedulePreset: text("schedule_preset").notNull().default("daily"),
  defaultRetentionDays: integer("default_retention_days").notNull().default(365),
  notifyPrefs: jsonb("notify_prefs").notNull().default({ email: true, critical: true }),
  emailDeliveryMode: text("email_delivery_mode").notNull().default("outbox"), // outbox | resend
});

export const cronDispatchRuns = gmbv.table("cron_dispatch_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  status: text("status").notNull().default("running"), // running | ok | error
  profilesConsidered: integer("profiles_considered").notNull().default(0),
  profilesRun: integer("profiles_run").notNull().default(0),
  error: text("error"),
});

export const diffRuns = gmbv.table("diff_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  fromSnapshotId: uuid("from_snapshot_id"),
  toSnapshotId: uuid("to_snapshot_id").notNull(),
  status: text("status").notNull(), // computed | suppressed | error
  suppressionReason: text("suppression_reason"),
  incompleteResources: jsonb("incomplete_resources").notNull().default([]),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const snapshotRuns = gmbv.table("snapshot_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  profileId: uuid("profile_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  orgId: uuid("org_id").notNull().references(() => orgs.id, { onDelete: "cascade" }),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  trigger: text("trigger").notNull().default("manual"), // manual | cron | simulate
  requestedBy: uuid("requested_by"),
  scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  status: text("status").notNull().default("running"), // queued | running | ok | partial | error | skipped
  itemsBackedUp: integer("items_backed_up").notNull().default(0),
  error: text("error"),
});

export const snapshotPurgeEvents = gmbv.table("snapshot_purge_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  orgIdCopy: uuid("org_id_copy"),
  profileIdCopy: uuid("profile_id_copy"),
  reason: text("reason").notNull(),
  requestId: text("request_id").notNull().unique(),
  actorUserId: uuid("actor_user_id"),
  snapshotCount: integer("snapshot_count").notNull().default(0),
  firstSequence: integer("first_sequence"),
  lastSequence: integer("last_sequence"),
  firstHash: text("first_hash"),
  lastHash: text("last_hash"),
  signature: text("signature"),
  signingKeyId: text("signing_key_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const seedState = gmbv.table("seed_state", {
  dataset: text("dataset").primaryKey(),
  version: integer("version").notNull().default(1),
  activeOrgId: uuid("active_org_id"),
  resetGeneration: integer("reset_generation").notNull().default(0),
  appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
  lastResetAt: timestamp("last_reset_at", { withTimezone: true }),
});

// Convenience type exports
export type User = typeof users.$inferSelect;
export type Org = typeof orgs.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type Snapshot = typeof snapshots.$inferSelect;
export type Change = typeof changes.$inferSelect;
export type Incident = typeof incidents.$inferSelect;
export type Alert = typeof alerts.$inferSelect;
export type Packet = typeof packets.$inferSelect;
export type PacketVersion = typeof packetVersions.$inferSelect;
export type ShareLink = typeof shareLinks.$inferSelect;
export type ApiKey = typeof apiKeys.$inferSelect;
export type SnapshotRun = typeof snapshotRuns.$inferSelect;
