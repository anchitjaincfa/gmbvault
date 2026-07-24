import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { demoLogin, loginWithPassword } from "@/lib/auth/actions";
import { FIXTURES } from "@/db/fixtures/ids";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  missing: "Email and password are required.",
  invalid: "Invalid email or password.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const errorMessage = error ? ERRORS[error] ?? "Something went wrong." : null;
  return (
    <div className="grid min-h-dvh place-items-center bg-muted/30 px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <Link href="/" className="flex justify-center">
          <Logo className="text-lg" />
        </Link>

        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-xl">Welcome back</CardTitle>
            <CardDescription>Sign in to your evidence vault</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form action={demoLogin}>
              <Button type="submit" className="w-full" size="lg">
                <Sparkles className="size-4" /> One-click demo login <ArrowRight className="size-4" />
              </Button>
            </form>
            <p className="text-center text-xs text-muted-foreground">
              Loads a pre-seeded agency with 3 profiles, 40 days of history and 2 live incidents.
            </p>

            <div className="relative">
              <Separator />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-2 text-xs text-muted-foreground">
                or
              </span>
            </div>

            {errorMessage && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-center text-sm text-destructive">
                {errorMessage}
              </p>
            )}

            <form action={loginWithPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" placeholder="you@business.com" defaultValue={FIXTURES.user.email} autoComplete="username" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" name="password" type="password" placeholder="••••••••" defaultValue={FIXTURES.user.password} autoComplete="current-password" />
              </div>
              <Button type="submit" variant="outline" className="w-full">
                Sign in with email
              </Button>
            </form>

            <p className="text-center text-xs text-muted-foreground">
              Demo credentials pre-filled: <span className="font-mono">{FIXTURES.user.email}</span> / <span className="font-mono">{FIXTURES.user.password}</span>
            </p>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          <Link href="/" className="hover:text-foreground">← Back to home</Link>
        </p>
      </div>
    </div>
  );
}
