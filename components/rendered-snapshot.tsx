import { Globe, MapPin, Phone, Star, Clock, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { SnapshotStateV1 } from "@/lib/gbp/types";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn("size-4", i <= Math.round(rating) ? "fill-[var(--warning)] text-[var(--warning)]" : "text-muted-foreground/40")}
        />
      ))}
    </span>
  );
}

const DAY_LABELS: Record<string, string> = {
  mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun",
};

/**
 * RENDERED SNAPSHOT (v1): a faithful reconstruction of the Google Business
 * Profile from captured, escaped data. Not a screenshot of Google.
 */
export function RenderedSnapshot({
  state,
  compact = false,
}: {
  state: SnapshotStateV1;
  compact?: boolean;
}) {
  const suspended = state.status === "suspended";
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
        <span className="font-medium uppercase tracking-wide">Rendered snapshot · reconstruction</span>
        {suspended ? (
          <Badge variant="destructive" className="gap-1"><ShieldAlert className="size-3" /> Suspended</Badge>
        ) : (
          <Badge variant="success">Live</Badge>
        )}
      </div>

      {suspended ? (
        <div className="space-y-3 p-6 text-center">
          <ShieldAlert className="mx-auto size-10 text-destructive" />
          <h3 className="text-lg font-semibold">{state.name}</h3>
          <p className="text-sm text-muted-foreground">
            This Google Business Profile is not currently visible to the public. Reviews, photos and posts are
            hidden while the listing is suspended.
          </p>
        </div>
      ) : (
        <div className="space-y-5 p-5">
          <div>
            <h3 className="text-xl font-semibold">{state.name}</h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium">{state.rating.toFixed(1)}</span>
              <Stars rating={state.rating} />
              <span className="text-muted-foreground">({state.reviewCount})</span>
              <span className="text-muted-foreground">· {state.primaryCategory}</span>
            </div>
          </div>

          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 text-muted-foreground" /> {state.address}</div>
            {state.phone && <div className="flex items-center gap-2"><Phone className="size-4 text-muted-foreground" /> {state.phone}</div>}
            {state.website && (
              <div className="flex items-center gap-2 truncate"><Globe className="size-4 text-muted-foreground" /> <span className="truncate">{state.website}</span></div>
            )}
          </div>

          {!compact && (
            <>
              <div>
                <div className="mb-2 flex items-center gap-2 text-sm font-medium"><Clock className="size-4" /> Hours</div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
                  {Object.entries(state.hours).map(([day, hrs]) => (
                    <div key={day} className="flex justify-between">
                      <span className="text-muted-foreground">{DAY_LABELS[day] ?? day}</span>
                      <span>{hrs}</span>
                    </div>
                  ))}
                </div>
              </div>

              {state.photos.length > 0 && (
                <div>
                  <div className="mb-2 text-sm font-medium">Photos ({state.photoCount})</div>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {state.photos.slice(0, 6).map((p) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={p.externalPhotoId} src={p.url} alt={p.category} className="aspect-square w-full rounded-md object-cover" />
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-2 text-sm font-medium">Recent reviews</div>
                <div className="space-y-3">
                  {state.reviews.slice(0, 4).map((r) => (
                    <div key={r.externalReviewId} className="rounded-lg border p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{r.authorName}</span>
                        <Stars rating={r.rating} />
                      </div>
                      {r.text && <p className="mt-1 text-sm text-muted-foreground">{r.text}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
