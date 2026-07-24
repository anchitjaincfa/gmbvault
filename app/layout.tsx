import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

const appUrl = process.env.APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "GMBVault — Backup & evidence vault for Google Business Profiles",
    template: "%s · GMBVault",
  },
  description:
    "Automated, tamper-evident backups of your Google Business Profile. Dated, hash-chained snapshots become a one-click appeal packet when Google suspends or a review disappears.",
  openGraph: {
    title: "GMBVault",
    description:
      "Automated, tamper-evident backups of your Google Business Profile — turned into a court-ready appeal packet.",
    url: appUrl,
    siteName: "GMBVault",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          {children}
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
