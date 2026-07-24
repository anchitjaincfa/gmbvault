import Link from "next/link";
import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <Logo />
          <p className="max-w-sm">
            Tamper-evident backups for Google Business Profiles. Built as a product demo — not
            affiliated with Google.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <a href="/#how" className="hover:text-foreground">How it works</a>
          <a href="/#pricing" className="hover:text-foreground">Pricing</a>
          <Link href="/appeals-guide" className="hover:text-foreground">Appeals guide</Link>
          <Link href="/login" className="hover:text-foreground">Open demo</Link>
        </div>
      </div>
      <div className="border-t py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} GMBVault. A demonstration project.
      </div>
    </footer>
  );
}
