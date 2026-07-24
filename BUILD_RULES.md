# GMBVault — Agent build rules (READ FIRST)

You are building pages for GMBVault (a Google Business Profile backup + tamper-evident evidence vault),
Next.js 16 (App Router, React 19, Turbopack) + Tailwind v4 + shadcn/ui + Drizzle + Supabase Postgres.
The Foundation (schema, engine, evidence, data/action layer, UI primitives, app shell) is DONE and DEPLOYED GREEN.
You only ADD your assigned page/component files. Build must stay green.

## HARD RULES
1. DO NOT run git, npm, vercel, next build, or any shell/deploy command. Only write/edit files in your owned paths.
2. DO NOT edit Foundation files: db/**, lib/env.ts, lib/db*, lib/evidence.ts, lib/engine.ts, lib/diff.ts,
   lib/seed.ts, lib/demo.ts, lib/data.ts, lib/packets.ts, lib/verify.ts, lib/actions.ts, lib/authz.ts,
   lib/auth/**, lib/gbp/**, lib/format.ts, components/ui/**, components/rendered-snapshot.tsx,
   components/evidence-receipt.tsx, components/app-*.tsx, components/site-*.tsx, components/logo.tsx,
   components/theme-*.tsx, app/layout.tsx, app/globals.css, app/(dashboard)/layout.tsx, proxy.ts.
   If you need a new column or lib function, STOP and note it in your final report — do not add it.
3. DO NOT add npm dependencies. Only use what's in package.json.
4. Imports use the `@/` alias (e.g. `@/lib/data`, `@/components/ui/card`).

## NEXT 16 RULES (breaking these = red build)
- `params` and `searchParams` are **Promises**. `export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; }`
- Route handlers: `export async function GET(req: Request, { params }: { params: Promise<{ id: string }> })` — use Web `Request`/`Response`.
- `cookies()`, `headers()` are async (`await cookies()`). Never at module scope.
- Any component using hooks, onClick, useState, useTransition, browser APIs, or recharts MUST start with `"use client";` as the first line.
- Data fetching happens in **server components** (async function, call `@/lib/data` functions directly). Pass plain serializable data to client components.
- Recharts must live in a `"use client"` leaf component; pass it plain arrays only.
- Don't export non-const/route-config values from page/route/layout files beyond the allowed ones.
- Metadata: `export const metadata = { title: "..." }` in server components only.

## AUTH / SCOPING
- App pages are under `app/(dashboard)/app/**` and are already gated by the dashboard layout + proxy.
- In each app page, get the session + org id: `import { requireSession } from "@/lib/authz"; const s = await requireSession();` then use `s.orgId`, `s.userId`, `s.role`, `s.name`.
- ALWAYS scope reads by `s.orgId` (the `@/lib/data` functions already take orgId — pass `s.orgId`).
- For a resource by id, verify ownership: `assertProfileInOrg(id, s.orgId)`, `assertPacketInOrg`, `assertIncidentInOrg` from `@/lib/authz` (return the row or null → if null, call `notFound()` from next/navigation).

## AVAILABLE UI PRIMITIVES (`@/components/ui/*`)
button, card (Card/CardHeader/CardTitle/CardDescription/CardContent/CardFooter/CardAction), badge (variants: default|secondary|destructive|outline|success|warning),
input, textarea, label, table (Table/TableHeader/TableBody/TableRow/TableHead/TableCell), tabs (Tabs/TabsList/TabsTrigger/TabsContent),
dialog, sheet, dropdown-menu, select (Select/SelectTrigger/SelectValue/SelectContent/SelectItem), separator, avatar (Avatar/AvatarFallback), tooltip, alert (Alert/AlertTitle/AlertDescription), skeleton, progress, sonner (`import { toast } from "sonner"`).
Chart: `@/components/ui/chart` exports ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig (recharts wrapper — client only).
Icons: `lucide-react`. Utility: `cn` from `@/lib/utils`. Formatting: `@/lib/format` (fmtDate, fmtDateTime, fmtRelative, shortHash, initials, fmtRating, PLAN_LABELS, SEVERITY_LABELS).

## SHARED PRESENTATIONAL COMPONENTS (import, don't recreate)
- `@/components/rendered-snapshot` → `RenderedSnapshot({ state, compact? })` renders a GBP listing reconstruction from a `SnapshotStateV1`.
- `@/components/evidence-receipt` → `EvidenceReceipt({ sequence, contentHash, previousHash, signature, signatureAlgorithm, signingKeyId, capturedAt?, verdict? })`.

## DATA LAYER (`@/lib/data`, server-only — call from server components)
- listProfiles(orgId) → ProfileSummary[] {id,name,address,primaryCategory,status,externalLocationId,latestRating,latestReviewCount,latestPhotoCount,snapshotCount,lastSnapshotAt,openIncidents}
- getProfile(orgId, profileId) → profile row | null
- ratingHistory(profileId) → RatingPoint[] {sequence,rating,reviewCount,takenAt(ISO string)}
- listSnapshots(profileId, limit?) → [{id,sequence,kind,takenAt,rating,reviewCount,photoCount,completeness,contentHash,previousHash}]
- getSnapshot(snapshotId) → { snapshot, profile, captureResults[], reviews[], state: SnapshotStateV1 } | null
- snapshotOrgId(snapshotId) → orgId | null
- profileChanges(profileId, limit?) → change rows; transitionChanges(toSnapshotId) → change rows
- listIncidents(orgId) → [{ incident, profileName }]; getIncident(orgId, incidentId) → { incident, profile, changes[], baseline, incidentSnap } | null
- listAlerts(orgId, limit?) → [{ alert, profileName }]; unreadAlertCount(orgId) → number
- listRuns(orgId, limit?) → [{ run, profileName }]
- listPackets(orgId) → [{ packet, profileName }]; getPacket(orgId, packetId) → { packet, profile, versions[] } | null
- getOrg(orgId), getOrgSettings(orgId), listMembers(orgId) → [{membership,user}], listApiKeys(orgId), listOutbox(orgId,limit?)
- dashboardStats(orgId) → { profiles, snapshots, openIncidents, unreadAlerts, protectedReviews }
- Packet helpers (`@/lib/packets`): listShareLinksForPacket(packetId) → [{link, version, packetVersionId}]; resolveShareToken(token) → { link, packetVersion, manifest } | null (for public pages — NOT server-only-guarded, safe in public route).
- Verify (`@/lib/verify`): verifyProfileChain(profileId) → { result:{ok,count,records[]}, snapshots[] }; verifySnapshotReceipt(snapshotId) → { snapshot, verdict } | null
- Diff (`@/lib/diff`): computeDiff({ prev:{state}|null, next:{state,completeness:'complete',incompleteResources:[]} }) → { status:'computed', changes } | { status:'suppressed', ... }. Use for the compare page (import types from `@/lib/gbp/types`).

## SERVER ACTIONS (`@/lib/actions`, call from client components or `<form action={...}>`)
- snapshotNow(profileId) ; simulateIncident(profileId, "review_attack"|"suspension") ; resetDemoAction()
- markAllAlertsRead()
- buildPacketFromIncident(incidentId) [redirects to /app/packets/:id] ; savePacket(packetId, formData) ; sealAndShareAction(packetId) → { token } ; revokeShareAction(shareLinkId, packetId)
- updateOrgSettings(formData) ; changePlan(plan) ; createApiKey(label) → { key, prefix } ; revokeApiKey(id) ; inviteMember(formData) ; resolveIncident(incidentId)
- Auth: `logout` from `@/lib/auth/actions`.

## TYPES
- `SnapshotStateV1` from `@/lib/gbp/types`: { name, address, phone, website, primaryCategory, categories[], hours:Record<string,string>, status:'active'|'suspended', rating, reviewCount, photoCount, reviews:[{externalReviewId,authorName,rating,text,googleCreatedAt}], photos:[{externalPhotoId,category,url,addedAt}], posts:[{externalPostId,summary,publishedAt}], qna:[{externalQuestionId,question,answer}] }
- Change row fields: { id, type, severity('info'|'warning'|'critical'), message?, before, after, fieldPath, entityType, externalEntityId, detectedAt, fromSnapshotId, toSnapshotId, fingerprint }. NOTE: the DB `changes` row has no `message` column — for display, derive a label from `type` (e.g. type.replace(/_/g,' ')) and show before/after.

## STYLE
- Match the existing look: Tailwind utility classes, `Card` for panels, `Badge` for status, muted-foreground for secondary text, generous spacing (space-y-6), max-w-6xl already applied by the layout.
- Severity colors: critical→destructive, warning→warning badge, info→secondary.
- Every page: a clear h1 (text-2xl font-bold) + short description. Include empty states.
- Keep it clean, modern, dense but readable. Dark and light both work (use theme tokens, never hardcoded colors).

## FINAL REPORT
When done, list the files you created and any Foundation gaps you hit (missing column/function) so the integrator can resolve them. DO NOT commit.
