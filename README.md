# GMBVault

**Automated backup + tamper-evident evidence vault for Google Business Profiles.**

Local businesses live and die by their Google Business Profile (GBP). Then one morning a
competitor flags the listing, a bot-review attack tanks the rating, or Google suspends the
profile with zero explanation — and the owner has no dated proof of what the listing looked
like before. GMBVault runs scheduled, cryptographically sealed backups of the entire profile
(reviews, photos, Q&A, posts, hours, categories), detects suspicious changes, and turns any
incident into a one-click, publicly verifiable **appeal packet**.

> Product demonstration. Not affiliated with Google. Runs on a realistic GBP **simulator** so
> incidents can be triggered on demand; a real Google Business Profile connector drops in behind
> the same `GbpConnector` interface.

## The core story

**Protected profile → suspicious change (incident) → dated, hash-chained before/after proof → sealed, verifiable appeal packet.**

## What makes the evidence credible

Anyone can save a screenshot — and anyone can edit one. GMBVault snapshots are:

- **Canonical-JSON hashed** — deterministic, reproducible `sha256` over the full captured state + manifest.
- **Hash-chained** — each snapshot references the previous snapshot's hash (`previousHash`), so inserting, removing, or reordering history breaks the chain.
- **Signed** — HMAC-SHA256 with a key ring (`signingKeyId`), verified on a public `/verify/:token` receipt page.
- **Append-only at the database** — the runtime role (`gmbvault_app`) has **no UPDATE/DELETE grant** on evidence tables, and a Postgres trigger rejects mutations. The app *physically cannot* rewrite history.
- **Completeness-aware** — captures carry per-resource `complete | partial | failed` status; diffs are **suppressed** on incomplete captures so a partial fetch never masquerades as "all reviews vanished."

Honest framing: this attests **GMBVault-verified** integrity, not third-party notarization. A
published-key + Merkle-root-to-transparency-log upgrade is the next trust milestone.

## Features

- One-click **demo login** (pre-seeded agency: 3 profiles, ~40 days of history, 2 live incidents) + **demo reset**
- Portfolio **dashboard**, per-profile analytics (rating & review-count charts), snapshot browser, snapshot compare
- **Change detection** (review deletions, rating drops, suspensions, review-bomb attacks, hours/category/photo changes) with severity scoring
- **Incidents** with before/after rendered snapshots, in-app **alerts** inbox, activity/run log
- **Appeal packets**: auto-drafted cover letter, sealed immutable versions, public share link, print / save-as-PDF, public evidence-receipt verification
- **Manual "Snapshot now"** + **"Simulate incident"**, guarded daily **cron** dispatcher
- Multi-tenant orgs & roles, **settings / billing / team / API keys**, a read-only **`/api/v1/profiles`** key-authenticated endpoint

## Architecture

- **Next.js 16** (App Router, React 19, Turbopack) + TypeScript + Tailwind v4 + shadcn/ui
- **Postgres** (Supabase) via **Drizzle** — all tables isolated in a dedicated `gmbvault` schema; functions/triggers in `gmbvault_private`
- Custom signed-cookie sessions (`jose` HS256, `bcryptjs`) — every query scoped by authenticated `orgId`
- Deployed on **Vercel**; the runtime connects through the Supavisor **transaction pooler** as a **least-privileged role** (`prepare:false`)

### Key modules

| Path | Responsibility |
| --- | --- |
| `lib/evidence.ts` | canonical JSON, hashing, HMAC signing, chain verification |
| `lib/gbp/*` | `GbpConnector` interface, `CaptureEnvelope`, deterministic simulator |
| `lib/engine.ts` | capture → seal → append snapshot → diff → alerts/incidents (advisory-locked tx) |
| `lib/diff.ts` | field-level typed change detection with completeness suppression |
| `lib/packets.ts` | packet build, seal-to-immutable-version, share-token resolution |
| `db/schema.ts` · `db/migrations/*` | schema, append-only triggers, `SECURITY DEFINER` demo-reset purge, role grants |

## Plugging in the real Google Business Profile API

Implement the `GbpConnector` interface (`lib/gbp/types.ts`) against the Google Business Profile
APIs (Business Information, Reviews, Media, Q&A) and return a `CaptureEnvelopeV1` with per-resource
completeness. Swap it in `lib/gbp/index.ts#getConnector()`. Everything downstream — sealing,
diffing, alerts, packets, verification — is unchanged.

## Local development

Environment variables (see `.env.example`): `DATABASE_URL` (pooler, restricted role), `SESSION_SECRET`,
`SIGNING_KEYS` (JSON key ring) + `ACTIVE_SIGNING_KEY_ID`, `CRON_SECRET`, `APP_URL`, optional `RESEND_API_KEY`.

Migrations live in `db/migrations/` and are applied out-of-band (never during `next build`); the demo
dataset is seeded via `POST /api/demo/reset`.
