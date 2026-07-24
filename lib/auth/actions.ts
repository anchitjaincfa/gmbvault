"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { memberships, orgs, users } from "@/db/schema";
import { createSession, destroySession } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { seedDemo } from "@/lib/seed";
import { FIXTURES } from "@/db/fixtures/ids";

async function sessionForUser(userId: string) {
  const user = (await db.select().from(users).where(eq(users.id, userId)).limit(1))[0];
  if (!user) throw new Error("user not found");
  const mem = (
    await db
      .select({ orgId: memberships.orgId, role: memberships.role, plan: orgs.plan })
      .from(memberships)
      .innerJoin(orgs, eq(orgs.id, memberships.orgId))
      .where(eq(memberships.userId, userId))
      .limit(1)
  )[0];
  if (!mem) throw new Error("no org membership");
  await createSession({
    userId: user.id,
    email: user.email,
    name: user.name,
    orgId: mem.orgId,
    role: mem.role,
    sessionVersion: user.sessionVersion,
  });
}

export async function demoLogin() {
  // Idempotent: fast when already seeded; self-heals a fresh database.
  await seedDemo();
  await sessionForUser(FIXTURES.user.id);
  redirect("/app");
}

export async function loginWithPassword(_prev: unknown, formData: FormData): Promise<{ error?: string }> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Email and password are required." };

  const user = (await db.select().from(users).where(eq(users.emailNormalized, email)).limit(1))[0];
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "Invalid email or password." };
  }
  await sessionForUser(user.id);
  redirect("/app");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
