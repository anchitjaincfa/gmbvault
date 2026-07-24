import { seedDemo } from "@/lib/seed";
import { resetDemo } from "@/lib/demo";
import { getSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// POST /api/demo/reset — seed (first run) or full reset (?force=1).
export async function POST(request: Request) {
  const url = new URL(request.url);
  const force = url.searchParams.get("force") === "1";
  const session = await getSession();
  try {
    const result = force ? await resetDemo(session?.userId ?? null) : await seedDemo();
    return Response.json({ ok: true, ...result });
  } catch (err) {
    return Response.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}

// Convenience GET so the deploy step can seed with a simple fetch.
export async function GET() {
  try {
    const result = await seedDemo();
    return Response.json({ ok: true, ...result });
  } catch (err) {
    return Response.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
