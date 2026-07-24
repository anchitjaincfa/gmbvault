import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileText,
  Fingerprint,
  History,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Star,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export default function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,color-mix(in_oklch,var(--primary)_18%,transparent),transparent)]" />
          <div className="mx-auto max-w-6xl px-4 py-20 text-center md:py-28">
            <Badge variant="secondary" className="mb-5 gap-1.5">
              <Lock className="size-3" /> Tamper-evident evidence vault
            </Badge>
            <h1 className="mx-auto max-w-3xl text-balance text-4xl font-bold tracking-tight md:text-6xl">
              When Google changes your listing, hold the receipts.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
              GMBVault runs automated, hash-chained backups of everything on your Google Business
              Profile — reviews, photos, Q&amp;A, hours, categories. When a review vanishes or Google
              suspends you, one click packages a dated evidence packet for your appeal.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg">
                <Link href="/login">
                  Open the live demo <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href="#how">See how it works</a>
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              One-click demo login — no signup. Pre-loaded with 40 days of history and two live incidents.
            </p>
          </div>
        </section>

        {/* Problem */}
        <section className="border-b bg-muted/30">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 md:grid-cols-3">
            {[
              { icon: ShieldAlert, title: "Suspended without warning", body: "A competitor flags your listing and Google pulls it down with zero explanation. Your appeal needs proof of what it looked like before." },
              { icon: Star, title: "Reviews disappear", body: "A hard-won 5★ review is gone overnight. Without a dated snapshot you can't even prove it existed." },
              { icon: AlertTriangle, title: "Silent edits", body: "Hours, categories and photos get changed by bad actors or Google itself. You find out when customers complain." },
            ].map((p) => (
              <div key={p.title} className="flex gap-4">
                <div className="mt-1 grid size-10 shrink-0 place-items-center rounded-lg bg-destructive/10 text-destructive">
                  <p.icon className="size-5" />
                </div>
                <div>
                  <h3 className="font-semibold">{p.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{p.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="scroll-mt-20 border-b">
          <div className="mx-auto max-w-6xl px-4 py-20">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight md:text-4xl">From backup to appeal in four steps</h2>
              <p className="mt-3 text-muted-foreground">Every capture is sealed the moment it lands, so it holds up as evidence later.</p>
            </div>
            <div className="mt-14 grid gap-6 md:grid-cols-4">
              {[
                { icon: Camera, step: "01", title: "Capture", body: "We snapshot your full profile on a schedule and render an exact reconstruction." },
                { icon: Fingerprint, step: "02", title: "Seal", body: "Each snapshot is canonicalized, SHA-256 hashed, chained to the last, and signed." },
                { icon: History, step: "03", title: "Detect", body: "Field-level diffs flag deletions, rating drops and suspensions — and alert you." },
                { icon: FileText, step: "04", title: "Appeal", body: "One click builds a dated before/after packet with a verifiable evidence receipt." },
              ].map((s) => (
                <Card key={s.step} className="relative">
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                        <s.icon className="size-5" />
                      </div>
                      <span className="text-2xl font-bold text-muted-foreground/30">{s.step}</span>
                    </div>
                    <h3 className="font-semibold">{s.title}</h3>
                    <p className="text-sm text-muted-foreground">{s.body}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Evidence integrity */}
        <section id="evidence" className="scroll-mt-20 border-b bg-muted/30">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 md:grid-cols-2">
            <div>
              <Badge variant="secondary" className="mb-4 gap-1.5">
                <ShieldCheck className="size-3" /> Why it holds up
              </Badge>
              <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Not just screenshots. A verifiable chain.</h2>
              <p className="mt-4 text-muted-foreground">
                Anyone can save a screenshot — and anyone can edit one. GMBVault snapshots are
                append-only and cryptographically chained, so a single tampered record breaks the
                whole chain and the verifier flags it.
              </p>
              <ul className="mt-6 space-y-3 text-sm">
                {[
                  "Canonical JSON hashing — deterministic and reproducible",
                  "Each snapshot references the previous hash (a tamper-evident chain)",
                  "HMAC signature with a key ring + public verification receipt",
                  "Database-enforced append-only: the app literally cannot rewrite history",
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--success)]" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-xs text-muted-foreground">
                Honest framing: this proves <em>GMBVault-attested</em> integrity, not third-party notarization.
                A published-key + transparency-log upgrade is on the roadmap.
              </p>
            </div>
            <Card className="overflow-hidden">
              <CardContent className="space-y-3 font-mono text-xs">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>evidence receipt</span>
                  <Badge variant="success" className="gap-1"><ShieldCheck className="size-3" /> chain verified</Badge>
                </div>
                <div className="space-y-1 rounded-md bg-muted p-3">
                  <div><span className="text-muted-foreground">sequence </span>#38</div>
                  <div className="truncate"><span className="text-muted-foreground">contentHash </span>a3f9c1e2…</div>
                  <div className="truncate"><span className="text-muted-foreground">previousHash </span>7b21d0aa…</div>
                  <div className="truncate"><span className="text-muted-foreground">signature </span>hmac-sha256:9de4…</div>
                </div>
                <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-destructive">
                  <div className="flex items-center gap-1.5 font-semibold"><Star className="size-3" /> review_deleted · critical</div>
                  <div className="mt-1 text-[11px]">5★ review by Maria R. present in #37, gone in #38</div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-20 border-b">
          <div className="mx-auto max-w-6xl px-4 py-20">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Simple pricing</h2>
              <p className="mt-3 text-muted-foreground">Start free. Upgrade when you manage more locations.</p>
            </div>
            <div className="mt-14 grid gap-6 md:grid-cols-3">
              {[
                { name: "Free", price: "$0", tagline: "Protect one profile", features: ["1 profile", "Weekly snapshots", "30-day retention", "In-app alerts"], cta: "Start free", highlight: false },
                { name: "Pro", price: "$29", tagline: "For serious local businesses", features: ["5 profiles", "Daily snapshots", "1-year retention", "Email alerts", "Appeal packets + share links"], cta: "Open demo", highlight: true },
                { name: "Agency", price: "$99", tagline: "Manage clients at scale", features: ["Unlimited profiles", "Twice-daily snapshots", "Unlimited retention", "Team seats & roles", "API access"], cta: "Open demo", highlight: false },
              ].map((t) => (
                <Card key={t.name} className={t.highlight ? "border-primary shadow-lg ring-1 ring-primary" : ""}>
                  <CardContent className="space-y-5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">{t.name}</h3>
                      {t.highlight && <Badge>Most popular</Badge>}
                    </div>
                    <div>
                      <span className="text-4xl font-bold">{t.price}</span>
                      <span className="text-muted-foreground">/mo</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{t.tagline}</p>
                    <ul className="space-y-2 text-sm">
                      {t.features.map((f) => (
                        <li key={f} className="flex items-center gap-2">
                          <CheckCircle2 className="size-4 text-[var(--success)]" /> {f}
                        </li>
                      ))}
                    </ul>
                    <Button asChild className="w-full" variant={t.highlight ? "default" : "outline"}>
                      <Link href="/login">{t.cta}</Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-b bg-muted/30">
          <div className="mx-auto max-w-3xl px-4 py-20">
            <h2 className="text-center text-3xl font-bold tracking-tight md:text-4xl">Questions</h2>
            <div className="mt-10 space-y-6">
              {[
                { q: "Is this affiliated with Google?", a: "No. GMBVault is an independent tool and this is a product demonstration. Google Business Profile is a trademark of Google." },
                { q: "How is a snapshot different from a screenshot?", a: "A screenshot is a single editable image. A GMBVault snapshot captures structured data, hashes it, chains it to the previous snapshot, and signs it — so tampering is detectable and the timeline is provable." },
                { q: "What happens when I get suspended?", a: "You open the incident, click ‘Build appeal packet’, and export a dated before/after packet plus a public evidence receipt to attach to your Google appeal." },
                { q: "Does the demo use real Google data?", a: "No. The demo runs on a realistic simulator so you can trigger incidents on demand. The architecture is built so a real Google Business Profile connector drops in behind the same interface." },
              ].map((item) => (
                <div key={item.q}>
                  <h3 className="font-semibold">{item.q}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{item.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section>
          <div className="mx-auto max-w-4xl px-4 py-20 text-center">
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Your listing is a business asset. Back it up.</h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              Click through the full product with pre-loaded data and two live incidents.
            </p>
            <Button asChild size="lg" className="mt-8">
              <Link href="/login">
                Open the live demo <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
