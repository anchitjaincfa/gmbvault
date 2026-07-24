import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(24),
  SIGNING_KEYS: z.string().min(1),
  ACTIVE_SIGNING_KEY_ID: z.string().min(1),
  CRON_SECRET: z.string().min(1),
  APP_URL: z.string().url().default("http://localhost:3000"),
  RESEND_API_KEY: z.string().optional().default(""),
});

// Parse lazily so importing this module never throws at build time.
let cached: z.infer<typeof schema> | null = null;

export function env() {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      "Invalid environment: " +
        parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
    );
  }
  cached = parsed.data;
  return cached;
}

export function signingKeys(): Record<string, string> {
  try {
    const parsed = JSON.parse(env().SIGNING_KEYS);
    if (parsed && typeof parsed === "object") return parsed as Record<string, string>;
  } catch {
    /* fall through */
  }
  throw new Error("SIGNING_KEYS must be a JSON object of { keyId: secret }");
}

export function activeSigningKey(): { keyId: string; secret: string } {
  const keys = signingKeys();
  const keyId = env().ACTIVE_SIGNING_KEY_ID;
  const secret = keys[keyId];
  if (!secret) throw new Error(`ACTIVE_SIGNING_KEY_ID '${keyId}' not present in SIGNING_KEYS`);
  return { keyId, secret };
}
