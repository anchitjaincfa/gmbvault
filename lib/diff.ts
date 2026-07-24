import { canonicalize, sha256 } from "@/lib/evidence";
import type {
  ChangeDraft,
  Completeness,
  DiffResult,
  ResourceType,
  SnapshotStateV1,
} from "@/lib/gbp/types";

function fp(parts: (string | null)[]): string {
  return sha256(parts.map((p) => p ?? "").join("|")).slice(0, 32);
}

/**
 * Field-level diff between two captured profile states, mapped to typed change
 * events. Returns a discriminated result so callers MUST handle suppression:
 * we never emit "reviews vanished" from a partial/failed capture.
 */
export function computeDiff(input: {
  prev: { state: SnapshotStateV1 } | null;
  next: { state: SnapshotStateV1; completeness: Completeness; incompleteResources: ResourceType[] };
}): DiffResult {
  const { prev, next } = input;

  if (next.completeness !== "complete") {
    return {
      status: "suppressed",
      reason: "incomplete-capture",
      incompleteResources: next.incompleteResources,
    };
  }

  // First snapshot: nothing to compare against.
  if (!prev) return { status: "computed", changes: [] };

  const a = prev.state;
  const b = next.state;
  const changes: ChangeDraft[] = [];

  // --- Suspension --------------------------------------------------------
  if (a.status !== "suspended" && b.status === "suspended") {
    changes.push({
      entityType: "profile",
      externalEntityId: null,
      type: "profile_suspended",
      fieldPath: "status",
      before: a.status,
      after: b.status,
      severity: "critical",
      fingerprint: fp(["profile_suspended", "status"]),
      message: "Profile was suspended by Google — public listing is no longer visible.",
    });
  } else if (a.status === "suspended" && b.status === "active") {
    changes.push({
      entityType: "profile",
      externalEntityId: null,
      type: "profile_reinstated",
      fieldPath: "status",
      before: a.status,
      after: b.status,
      severity: "info",
      fingerprint: fp(["profile_reinstated", "status"]),
      message: "Profile was reinstated.",
    });
  }

  // --- Rating ------------------------------------------------------------
  const dr = Number((b.rating - a.rating).toFixed(2));
  if (dr <= -0.3) {
    changes.push({
      entityType: "profile",
      externalEntityId: null,
      type: "rating_dropped",
      fieldPath: "rating",
      before: a.rating,
      after: b.rating,
      severity: dr <= -0.7 ? "critical" : "warning",
      fingerprint: fp(["rating_dropped", `${a.rating}->${b.rating}`]),
      message: `Average rating dropped ${Math.abs(dr).toFixed(1)} stars (${a.rating.toFixed(1)} → ${b.rating.toFixed(1)}).`,
    });
  } else if (dr >= 0.3) {
    changes.push({
      entityType: "profile",
      externalEntityId: null,
      type: "rating_rose",
      fieldPath: "rating",
      before: a.rating,
      after: b.rating,
      severity: "info",
      fingerprint: fp(["rating_rose", `${a.rating}->${b.rating}`]),
      message: `Average rating rose ${dr.toFixed(1)} stars.`,
    });
  }

  // --- Reviews (deletions are the crown-jewel evidence) ------------------
  const prevReviews = new Map(a.reviews.map((r) => [r.externalReviewId, r]));
  const nextReviews = new Map(b.reviews.map((r) => [r.externalReviewId, r]));
  for (const [id, r] of prevReviews) {
    if (!nextReviews.has(id)) {
      changes.push({
        entityType: "review",
        externalEntityId: id,
        type: "review_deleted",
        fieldPath: null,
        before: r,
        after: null,
        severity: r.rating >= 4 ? "critical" : "warning",
        fingerprint: fp(["review_deleted", id]),
        message: `A ${r.rating}★ review by ${r.authorName} disappeared.`,
      });
    }
  }
  let added = 0;
  let addedNegative = 0;
  for (const [id, r] of nextReviews) {
    if (!prevReviews.has(id)) {
      added++;
      if (r.rating <= 2) addedNegative++;
    }
  }
  if (addedNegative >= 3) {
    changes.push({
      entityType: "profile",
      externalEntityId: null,
      type: "review_attack_suspected",
      fieldPath: null,
      before: null,
      after: { addedNegative },
      severity: "critical",
      fingerprint: fp(["review_attack", `${b.reviewCount}`]),
      message: `${addedNegative} negative reviews appeared at once — possible review-bomb attack.`,
    });
  }

  // --- Photos ------------------------------------------------------------
  const prevPhotos = new Set(a.photos.map((p) => p.externalPhotoId));
  const nextPhotos = new Set(b.photos.map((p) => p.externalPhotoId));
  let removedPhotos = 0;
  for (const id of prevPhotos) if (!nextPhotos.has(id)) removedPhotos++;
  if (removedPhotos > 0) {
    changes.push({
      entityType: "photo",
      externalEntityId: null,
      type: "photos_removed",
      fieldPath: "photos",
      before: a.photoCount,
      after: b.photoCount,
      severity: removedPhotos >= 3 ? "warning" : "info",
      fingerprint: fp(["photos_removed", `${a.photoCount}->${b.photoCount}`]),
      message: `${removedPhotos} photo(s) removed from the profile.`,
    });
  }

  // --- Hours (canonicalized: JSONB round-trips reorder object keys) -------
  if (canonicalize(a.hours) !== canonicalize(b.hours)) {
    changes.push({
      entityType: "hours",
      externalEntityId: null,
      type: "hours_changed",
      fieldPath: "hours",
      before: a.hours,
      after: b.hours,
      severity: "warning",
      fingerprint: fp(["hours_changed", canonicalize(b.hours)]),
      message: "Business hours changed.",
    });
  }

  // --- Category ----------------------------------------------------------
  if (a.primaryCategory !== b.primaryCategory) {
    changes.push({
      entityType: "category",
      externalEntityId: null,
      type: "primary_category_changed",
      fieldPath: "primaryCategory",
      before: a.primaryCategory,
      after: b.primaryCategory,
      severity: "warning",
      fingerprint: fp(["primary_category_changed", b.primaryCategory]),
      message: `Primary category changed from "${a.primaryCategory}" to "${b.primaryCategory}".`,
    });
  }
  for (const c of a.categories) {
    if (!b.categories.includes(c)) {
      changes.push({
        entityType: "category",
        externalEntityId: c,
        type: "category_removed",
        fieldPath: "categories",
        before: c,
        after: null,
        severity: "warning",
        fingerprint: fp(["category_removed", c]),
        message: `Category "${c}" was removed.`,
      });
    }
  }

  // --- Core fields -------------------------------------------------------
  for (const field of ["name", "phone", "website", "address"] as const) {
    if (a[field] !== b[field]) {
      changes.push({
        entityType: "profile",
        externalEntityId: null,
        type: `${field}_changed`,
        fieldPath: field,
        before: a[field],
        after: b[field],
        severity: field === "name" ? "warning" : "info",
        fingerprint: fp([`${field}_changed`, String(b[field])]),
        message: `${field[0].toUpperCase() + field.slice(1)} changed.`,
      });
    }
  }

  return { status: "computed", changes };
}
