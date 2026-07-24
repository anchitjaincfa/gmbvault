import { digestOf } from "@/lib/evidence";
import {
  type CaptureEnvelopeV1,
  type GbpConnector,
  type Photo,
  type Post,
  type Qna,
  type ResourceResult,
  type ResourceType,
  type Review,
  type SnapshotStateV1,
  RESOURCE_TYPES,
} from "./types";

// Deterministic PRNG (mulberry32) — no Math.random, so captures are reproducible.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const FIRST_NAMES = ["Maria", "James", "Aisha", "David", "Sofia", "Liam", "Priya", "Noah", "Elena", "Marcus", "Grace", "Omar"];
const LAST_INITIALS = ["R.", "K.", "P.", "M.", "T.", "S.", "L.", "B.", "N.", "C."];
const POSITIVE = [
  "Absolutely fantastic service, will come back!",
  "Best in the neighborhood, highly recommend.",
  "The staff went above and beyond. Five stars.",
  "Clean, fast, and friendly. Couldn't ask for more.",
  "They fixed my problem in minutes. Lifesavers.",
  "Great value and even better people.",
];
const NEUTRAL = ["Decent experience overall.", "Good but a bit of a wait.", "Solid, nothing to complain about."];
const NEGATIVE_FAKE = [
  "Terrible, would not recommend.",
  "Worst experience ever. Avoid.",
  "Scam, stay away!!!",
  "Rude staff and overpriced.",
];
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

function baseBusiness(locationId: string) {
  const rnd = mulberry32(hashSeed(locationId));
  const pick = <T>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const streets = ["Main St", "Oak Ave", "Market St", "5th Ave", "Elm St", "Broadway", "Sunset Blvd"];
  const cities = ["Austin, TX", "Denver, CO", "Portland, OR", "Nashville, TN", "Columbus, OH"];
  const num = 100 + Math.floor(rnd() * 8900);
  return {
    address: `${num} ${pick(streets)}, ${pick(cities)}`,
    phone: `(${200 + Math.floor(rnd() * 700)}) ${100 + Math.floor(rnd() * 899)}-${1000 + Math.floor(rnd() * 8999)}`,
    reviewSeedCount: 22 + Math.floor(rnd() * 14),
  };
}

/** Full base pool of reviews for a location, each stamped with a "created day offset". */
function reviewPool(locationId: string, baseCount: number): (Review & { dayOffset: number })[] {
  const rnd = mulberry32(hashSeed(locationId + ":reviews"));
  const out: (Review & { dayOffset: number })[] = [];
  const span = 400;
  for (let i = 0; i < baseCount; i++) {
    const r = rnd();
    const rating = r > 0.78 ? 4 : r > 0.12 ? 5 : 3;
    const text = rating >= 5 ? POSITIVE[Math.floor(rnd() * POSITIVE.length)] : NEUTRAL[Math.floor(rnd() * NEUTRAL.length)];
    out.push({
      externalReviewId: `rev_${locationId}_${i}`,
      authorName: `${FIRST_NAMES[Math.floor(rnd() * FIRST_NAMES.length)]} ${LAST_INITIALS[Math.floor(rnd() * LAST_INITIALS.length)]}`,
      rating,
      text,
      googleCreatedAt: "", // filled per-capture
      dayOffset: Math.floor(rnd() * span),
    });
  }
  return out.sort((a, b) => a.dayOffset - b.dayOffset);
}

function daysAgoIso(fromIso: string, days: number): string {
  const d = new Date(fromIso);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export class SimulatedConnector implements GbpConnector {
  name = "simulated";
  version = "1.0.0";

  async capture(input: {
    profileId: string;
    externalLocationId: string;
    sequence: number;
    capturedAtIso: string;
    forceIncident?: "review_attack" | "suspension" | null;
    simulatePartial?: boolean;
  }): Promise<CaptureEnvelopeV1> {
    const { externalLocationId: loc, sequence, capturedAtIso, forceIncident, simulatePartial } = input;
    const base = baseBusiness(loc);
    const capturedAt = new Date(capturedAtIso);

    // Reviews present = those whose creation predates this capture. As sequence
    // grows over the seeded history the review set grows naturally.
    const pool = reviewPool(loc, base.reviewSeedCount);
    const growth = Math.min(pool.length, 8 + sequence); // more reviews as time passes
    let present = pool.slice(0, growth).map((r) => ({
      externalReviewId: r.externalReviewId,
      authorName: r.authorName,
      rating: r.rating,
      text: r.text,
      googleCreatedAt: daysAgoIso(capturedAtIso, r.dayOffset % 380),
    }));

    let status: "active" | "suspended" = "active";

    // Incident injection ---------------------------------------------------
    if (forceIncident === "review_attack") {
      // A genuine 5-star review disappears + a burst of fake 1-star reviews lands.
      const firstFive = present.findIndex((r) => r.rating === 5);
      if (firstFive >= 0) present.splice(firstFive, 1);
      const rnd = mulberry32(hashSeed(loc + ":attack"));
      for (let i = 0; i < 5; i++) {
        present.unshift({
          externalReviewId: `rev_${loc}_fake_${i}`,
          authorName: `${FIRST_NAMES[Math.floor(rnd() * FIRST_NAMES.length)]} ${LAST_INITIALS[Math.floor(rnd() * LAST_INITIALS.length)]}`,
          rating: 1,
          text: NEGATIVE_FAKE[i % NEGATIVE_FAKE.length],
          googleCreatedAt: daysAgoIso(capturedAtIso, 0),
        });
      }
    } else if (forceIncident === "suspension") {
      // Google suspension hides the public profile: reviews/photos vanish.
      status = "suspended";
      present = [];
    }

    const rating =
      present.length > 0 ? round1(present.reduce((s, r) => s + r.rating, 0) / present.length) : 0;

    // Photos / posts / qna --------------------------------------------------
    const prnd = mulberry32(hashSeed(loc + ":photos"));
    const photoCount = status === "suspended" ? 0 : 6 + Math.floor(prnd() * 10) + Math.floor(sequence / 10);
    const photos: Photo[] = Array.from({ length: photoCount }, (_, i) => ({
      externalPhotoId: `photo_${loc}_${i}`,
      category: ["exterior", "interior", "team", "product"][i % 4],
      url: `https://picsum.photos/seed/${loc}-${i}/400/300`,
      addedAt: daysAgoIso(capturedAtIso, (i * 11) % 300),
    }));

    const posts: Post[] =
      status === "suspended"
        ? []
        : Array.from({ length: 3 }, (_, i) => ({
            externalPostId: `post_${loc}_${i}`,
            summary: ["Weekend special is back!", "New hours starting Monday.", "Meet our newest team member."][i],
            publishedAt: daysAgoIso(capturedAtIso, i * 20 + 3),
          }));

    const qna: Qna[] = [
      { externalQuestionId: `q_${loc}_0`, question: "Do you take walk-ins?", answer: "Yes, walk-ins welcome!" },
      { externalQuestionId: `q_${loc}_1`, question: "Is there parking?", answer: status === "suspended" ? null : "Free lot in the back." },
    ];

    const hours: Record<string, string> = {};
    for (const d of DAYS) hours[d] = d === "sun" ? "closed" : d === "sat" ? "10:00-16:00" : "9:00-18:00";

    const state: SnapshotStateV1 = {
      name: businessName(loc),
      address: base.address,
      phone: base.phone,
      website: `https://${slug(loc)}.example.com`,
      primaryCategory: categoryFor(loc),
      categories: categoriesFor(loc),
      hours,
      status,
      rating,
      reviewCount: present.length,
      photoCount: photos.length,
      reviews: present,
      photos,
      posts,
      qna,
    };

    // Assemble the envelope with per-resource completeness + digests.
    const started = daysAgoIso(capturedAtIso, 0);
    const finished = new Date(capturedAt.getTime() + 1400).toISOString();

    const resultFor = <T>(rt: ResourceType, data: T, count: number): ResourceResult<T> => {
      const failed = simulatePartial && rt === "photos";
      return {
        resourceType: rt,
        completeness: failed ? "failed" : "complete",
        data: failed ? ([] as unknown as T) : data,
        itemCount: failed ? 0 : count,
        pageCount: 1,
        digest: digestOf(failed ? [] : data),
        error: failed ? { code: "rate_limited", message: "photos endpoint rate limited", retryable: true } : undefined,
      };
    };

    const resources: Record<ResourceType, ResourceResult<unknown>> = {
      profile: resultFor("profile", profileCore(state), 1),
      reviews: resultFor("reviews", state.reviews, state.reviews.length),
      photos: resultFor("photos", state.photos, state.photos.length),
      posts: resultFor("posts", state.posts, state.posts.length),
      qna: resultFor("qna", state.qna, state.qna.length),
    };

    return {
      schemaVersion: 1,
      captureId: `cap_${loc}_${sequence}`,
      profileRef: loc,
      connector: { name: this.name, version: this.version },
      startedAt: started,
      finishedAt: finished,
      requiredResources: RESOURCE_TYPES,
      resources,
    };
  }
}

function profileCore(s: SnapshotStateV1) {
  return {
    name: s.name,
    address: s.address,
    phone: s.phone,
    website: s.website,
    primaryCategory: s.primaryCategory,
    categories: s.categories,
    hours: s.hours,
    status: s.status,
  };
}

const NAMES = [
  "Bright Smile Dental",
  "Cornerstone Auto Repair",
  "Bloom & Petal Florist",
  "Summit Fitness Studio",
  "The Daily Grind Cafe",
  "Riverside Family Clinic",
  "Pawsome Pet Grooming",
  "Elite HVAC Services",
];
const CATEGORIES = ["Dentist", "Auto repair shop", "Florist", "Gym", "Coffee shop", "Medical clinic", "Pet groomer", "HVAC contractor"];

function idx(loc: string, mod: number) {
  return hashSeed(loc) % mod;
}
function businessName(loc: string) {
  return NAMES[idx(loc, NAMES.length)];
}
function categoryFor(loc: string) {
  return CATEGORIES[idx(loc, CATEGORIES.length)];
}
function categoriesFor(loc: string) {
  const primary = categoryFor(loc);
  const extras = ["Local business", "Service establishment"];
  return [primary, ...extras];
}
function slug(loc: string) {
  return businessName(loc).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export const simulatedConnector = new SimulatedConnector();
