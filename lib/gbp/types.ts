import { z } from "zod";

export const RESOURCE_TYPES = ["profile", "reviews", "photos", "posts", "qna"] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export type Completeness = "complete" | "partial" | "failed";

// ---------------------------------------------------------------------------
// Normalized profile state (the thing we snapshot & diff).
// ---------------------------------------------------------------------------
export const ReviewSchema = z.object({
  externalReviewId: z.string(),
  authorName: z.string(),
  rating: z.number().int().min(1).max(5),
  text: z.string().nullable().default(null),
  googleCreatedAt: z.string(),
});
export type Review = z.infer<typeof ReviewSchema>;

export const PhotoSchema = z.object({
  externalPhotoId: z.string(),
  category: z.string(),
  url: z.string(),
  addedAt: z.string(),
});
export type Photo = z.infer<typeof PhotoSchema>;

export const PostSchema = z.object({
  externalPostId: z.string(),
  summary: z.string(),
  publishedAt: z.string(),
});
export type Post = z.infer<typeof PostSchema>;

export const QnaSchema = z.object({
  externalQuestionId: z.string(),
  question: z.string(),
  answer: z.string().nullable().default(null),
});
export type Qna = z.infer<typeof QnaSchema>;

export const HoursSchema = z.record(z.string(), z.string()); // { mon: "9:00-17:00", ... }

export const SnapshotStateSchema = z.object({
  name: z.string(),
  address: z.string(),
  phone: z.string().nullable(),
  website: z.string().nullable(),
  primaryCategory: z.string(),
  categories: z.array(z.string()),
  hours: HoursSchema,
  status: z.enum(["active", "suspended"]),
  rating: z.number(),
  reviewCount: z.number().int(),
  photoCount: z.number().int(),
  reviews: z.array(ReviewSchema),
  photos: z.array(PhotoSchema),
  posts: z.array(PostSchema),
  qna: z.array(QnaSchema),
});
export type SnapshotStateV1 = z.infer<typeof SnapshotStateSchema>;

// ---------------------------------------------------------------------------
// Capture envelope: per-resource results with completeness.
// ---------------------------------------------------------------------------
export interface CaptureError {
  code: string;
  message: string;
  retryable: boolean;
}

export interface ResourceResult<T> {
  resourceType: ResourceType;
  completeness: Completeness;
  data: T;
  itemCount: number;
  pageCount: number;
  digest: string;
  error?: CaptureError;
}

export interface CaptureEnvelopeV1 {
  schemaVersion: 1;
  captureId: string;
  profileRef: string;
  connector: { name: string; version: string };
  startedAt: string;
  finishedAt: string;
  requiredResources: readonly ResourceType[];
  resources: Record<ResourceType, ResourceResult<unknown>>;
}

export interface GbpConnector {
  name: string;
  version: string;
  capture(input: {
    profileId: string;
    externalLocationId: string;
    sequence: number;
    capturedAtIso: string;
    forceIncident?: "review_attack" | "suspension" | null;
    simulatePartial?: boolean;
  }): Promise<CaptureEnvelopeV1>;
}

// ---------------------------------------------------------------------------
// Diff result: discriminated so callers must handle suppression.
// ---------------------------------------------------------------------------
export interface ChangeDraft {
  entityType: "profile" | "review" | "photo" | "post" | "qna" | "hours" | "category";
  externalEntityId: string | null;
  type: string;
  fieldPath: string | null;
  before: unknown;
  after: unknown;
  severity: "info" | "warning" | "critical";
  fingerprint: string;
  message: string;
}

export type DiffResult =
  | { status: "computed"; changes: ChangeDraft[] }
  | {
      status: "suppressed";
      reason: "incomplete-capture" | "different-profile" | "invalid-order";
      incompleteResources: ResourceType[];
    };
