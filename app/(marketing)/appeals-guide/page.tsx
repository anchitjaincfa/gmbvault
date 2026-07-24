import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardList,
  FileText,
  Fingerprint,
  MessageSquareWarning,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const metadata = { title: "Google Business Profile appeals guide" };

const STEPS = [
  {
    title: "Confirm what actually happened",
    body: "Before you write a word to Google, nail down the facts. Open your Business Profile in the Google Maps / Search app or business.google.com and check: is the listing fully suspended (it disappears from Search and Maps), soft-suspended (it's visible but edits are locked or a warning banner appears), or is it a narrower issue — a review removed, a photo stripped, hours reverted? Check the Business Profile notifications and your registered email for a policy-violation notice; it usually names the rule Google believes you broke (e.g. misrepresentation, ineligible business, duplicate listing, spam).",
  },
  {
    title: "Do not create a new listing",
    body: "This is the single most common appeal-killing mistake. Creating a duplicate profile while the original is suspended almost always triggers Google's duplicate-detection systems and can get the new listing suspended too, or flag your whole account for further review. Keep the original profile and appeal it — a second listing makes you look like you're trying to evade enforcement, even when you're not.",
  },
  {
    title: "Gather your evidence before you appeal",
    body: "Google's appeal reviewers are triaging a high volume of cases with limited context. The businesses that win are the ones that make the reviewer's job easy: a clear timeline, dated proof of what the listing looked like before the change, and a business record that supports legitimacy. Pull together the evidence described in the next section before you submit anything — you generally get one serious shot at a written appeal before a case gets escalated or closed.",
  },
  {
    title: "File the appeal through the correct channel",
    body: "Use the in-product appeal flow (Business Profile Manager → the suspended listing → \"Request review\" / \"Appeal\") rather than generic Google Support, since it's routed to the team that handles profile enforcement and keeps your evidence attached to the case. If that flow isn't available, use the Business Profile help form, or Search Console business-related contact form. Reference your Business Profile ID (Google may ask for a specific location or a support case number) and your registered account email so the reviewer can match the case quickly.",
  },
  {
    title: "Write a tight, factual appeal narrative",
    body: "Keep it short and unemotional: what the business is, how long it's operated at this address, why you believe the suspension was triggered in error (or, if you made a genuine mistake, that you've corrected it), and a bullet list of the evidence attached. Avoid arguing with the policy itself — argue the facts. Reviewers respond far better to \"here is proof the business has operated at this address since 2019\" than to \"this policy is unfair.\"",
  },
  {
    title: "Track the case and be ready to re-appeal",
    body: "Most first appeals get a response within a few business days to a couple of weeks, though contested cases (address verification, business-category disputes) can run longer. If you're denied without a clear reason, you're generally allowed to appeal again — but a second appeal with the same evidence rarely succeeds. Use the denial as a signal for what's missing and strengthen your documentation before resubmitting. If a resolution stalls, the Google Business Profile community forum (staffed by Google product experts) is a legitimate secondary escalation path.",
  },
];

const EVIDENCE = [
  {
    title: "A dated snapshot of the listing before the incident",
    body: "The single most persuasive artifact is proof of exactly what your profile looked like — name, address, category, hours, photos, reviews — on a specific date before the change. A plain screenshot is easy to dismiss because anyone can edit an image. A structured, hash-chained snapshot with a timestamp is much harder to argue with.",
  },
  {
    title: "Business legitimacy documents",
    body: "Business license or registration, a recent utility bill or lease at the listed address, and a photo of your storefront signage. These directly counter the two most common suspension reasons: 'ineligible business' and 'address not verifiable.'",
  },
  {
    title: "A before/after diff of what changed",
    body: "If a review disappeared, hours reverted, or a category was silently removed, show the exact field-level change with dates: what it was, what it became, and when the change occurred relative to any policy notice you received.",
  },
  {
    title: "Proof of ownership and operating history",
    body: "Tax filings, an EIN letter, or invoices showing the business has operated continuously. Long, unbroken operating history is one of the strongest signals against a 'this listing is spam or fake' determination.",
  },
  {
    title: "A record of who else has access to the listing",
    body: "If you suspect a competitor abused the 'suggest an edit' flow or a former employee still has manager access, a list of current authorized managers (and when they were added) helps Google's team see the attack surface.",
  },
];

const FAQ = [
  {
    q: "How long does a Google Business Profile appeal take?",
    a: "It varies widely — anywhere from a few days to several weeks depending on case volume and complexity. Address-verification and reinstatement-after-suspension cases tend to take longer than a single-field correction.",
  },
  {
    q: "Can I lose my profile permanently?",
    a: "Yes, in cases of repeated or severe policy violations, or when Google concludes a business is not real or not eligible for a listing. This is why documentation and a clean history matter — most permanent removals follow a pattern, not a single incident.",
  },
  {
    q: "Will Google tell me exactly why I was suspended?",
    a: "Not always, and rarely in detail. Notices usually cite a policy category (e.g. 'representation of your business,' 'prohibited or restricted content') rather than the specific triggering event. Your job in the appeal is to address the most plausible cause head-on.",
  },
  {
    q: "Does responding fast matter?",
    a: "It doesn't change the queue position of your appeal, but it does matter for evidence quality — the sooner you act after a change, the more complete and recent your supporting documentation will be, and the less time a bad-faith competitor has to keep reporting your listing.",
  },
  {
    q: "Is GMBVault affiliated with Google?",
    a: "No. GMBVault is an independent tool that helps you keep continuous, tamper-evident backups of your own listing data so you have real evidence ready if you ever need to appeal. It doesn't file appeals on your behalf or have any special relationship with Google.",
  },
];

export default function AppealsGuidePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="border-b bg-muted/30">
          <div className="mx-auto max-w-3xl px-4 py-16">
            <Badge variant="secondary" className="mb-5 gap-1.5">
              <ShieldAlert className="size-3" /> Appeals guide
            </Badge>
            <h1 className="text-balance text-4xl font-bold tracking-tight md:text-5xl">
              How to appeal a Google Business Profile suspension
            </h1>
            <p className="mt-5 text-lg text-muted-foreground">
              A practical, step-by-step walkthrough for getting a suspended or downgraded Google
              Business Profile listing reinstated — plus what evidence actually moves the needle
              with a reviewer.
            </p>
          </div>
        </section>

        <article className="mx-auto max-w-3xl px-4 py-14">
          <section className="space-y-4">
            <h2 className="text-2xl font-bold tracking-tight">Why suspensions and review loss happen</h2>
            <p className="text-muted-foreground leading-relaxed">
              Google Business Profile suspensions almost never come out of nowhere, even when they
              feel that way. Behind the scenes, they're usually triggered by one of a handful of
              causes: an automated policy scan flagging your listing's name, category or content as
              non-compliant; a competitor abusing the public "suggest an edit" flow to report your
              business as closed, duplicate, or ineligible; a genuine mistake in how the listing
              represents the business (a virtual office listed as a storefront, a shared address with
              other businesses, keyword-stuffed business names); or a bulk enforcement sweep that
              catches legitimate businesses alongside spam. Review loss follows a similar pattern —
              Google periodically removes reviews it judges to violate content policies, and
              occasionally that sweep takes a genuine, hard-won review down with it.
            </p>
            <p className="text-muted-foreground leading-relaxed">
              The common thread in every case: Google's enforcement systems act first and explain
              later, if at all. That's exactly why continuous documentation matters — by the time you
              notice something's wrong, the "before" state is already gone unless you captured it.
            </p>
          </section>

          <section className="mt-14 space-y-6">
            <h2 className="text-2xl font-bold tracking-tight">
              Step by step: how to appeal a suspension
            </h2>
            <ol className="space-y-6">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                    {i + 1}
                  </div>
                  <div>
                    <h3 className="font-semibold">{step.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-14 space-y-6">
            <div className="flex items-center gap-2">
              <ClipboardList className="size-5 text-primary" />
              <h2 className="text-2xl font-bold tracking-tight">What evidence to include</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              Reviewers move fast and see a lot of thin, emotional appeals. The ones that succeed
              are boring in the best way — factual, dated, and easy to verify at a glance.
            </p>
            <ul className="space-y-4">
              {EVIDENCE.map((e) => (
                <li key={e.title} className="rounded-lg border p-4">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--success)]" />
                    <div>
                      <p className="font-medium">{e.title}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{e.body}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-14 space-y-4">
            <div className="flex items-center gap-2">
              <Fingerprint className="size-5 text-primary" />
              <h2 className="text-2xl font-bold tracking-tight">How GMBVault helps</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              GMBVault runs continuous, scheduled backups of your entire Google Business Profile —
              hours, categories, photos, posts, Q&amp;A, and every review — and seals each snapshot
              with a SHA-256 content hash chained to the one before it. That means when a review
              disappears or a suspension hits, you don't have to reconstruct the past from memory or
              a stray screenshot: you already have a dated, tamper-evident record of exactly what the
              listing looked like.
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { icon: Camera, label: "Automatic snapshots", body: "Scheduled captures on your chosen cadence, plus one-click manual snapshots before risky changes." },
                { icon: AlertTriangle, label: "Change detection", body: "Field-level diffs flag deletions, rating drops and suspensions the moment they're detected." },
                { icon: FileText, label: "One-click packets", body: "Build a dated before/after evidence packet with a verifiable receipt to attach to your appeal." },
              ].map((f) => (
                <Card key={f.label}>
                  <CardContent className="space-y-2">
                    <f.icon className="size-5 text-primary" />
                    <p className="text-sm font-semibold">{f.label}</p>
                    <p className="text-xs text-muted-foreground">{f.body}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          <section className="mt-14 space-y-6">
            <div className="flex items-center gap-2">
              <MessageSquareWarning className="size-5 text-primary" />
              <h2 className="text-2xl font-bold tracking-tight">Frequently asked questions</h2>
            </div>
            <div className="space-y-6">
              {FAQ.map((item) => (
                <div key={item.q}>
                  <h3 className="font-semibold">{item.q}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </div>
              ))}
            </div>
          </section>

          <Card className="mt-16 border-primary/30 bg-primary/5">
            <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
              <ShieldCheck className="size-8 text-primary" />
              <h2 className="text-xl font-bold">Don't wait for a suspension to start documenting</h2>
              <p className="max-w-md text-sm text-muted-foreground">
                Open the live GMBVault demo to see a hash-chained snapshot history, a simulated
                suspension, and a real appeal packet built end-to-end.
              </p>
              <Button asChild size="lg" className="mt-2">
                <Link href="/login">
                  Open the live demo <ArrowRight className="size-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
