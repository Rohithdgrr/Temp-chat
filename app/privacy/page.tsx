import type { Metadata } from "next";
import Link from "next/link";
import { Cloud, Database, FileX, Lock, Shield, UserX } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <div className="relative min-h-dvh bg-background text-foreground">
      <div
        className="bg-hero-glow pointer-events-none fixed inset-x-0 top-0 h-80 opacity-65"
        aria-hidden="true"
      />
      <SiteHeader />
      <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8 sm:mb-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-card/80 px-3 py-1 text-xs font-semibold text-primary shadow-sm backdrop-blur">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            Privacy
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-2 text-xs font-medium text-muted-foreground sm:text-sm">
            Last updated: December 24, 2026
          </p>
        </div>

        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Data Collection</h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              TempChat is designed with privacy in mind. We collect only what is
              needed to run temporary rooms and file links:
            </p>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground sm:pl-6 sm:text-base">
              <li>
                <strong className="text-foreground">Room codes:</strong>{" "}
                temporary identifiers for chat rooms.
              </li>
              <li>
                <strong className="text-foreground">Messages:</strong> stored
                until the room expires or you delete them.
              </li>
              <li>
                <strong className="text-foreground">Nicknames:</strong> the
                display name you choose when creating or joining.
              </li>
              <li>
                <strong className="text-foreground">Files:</strong> attachments
                stored in private Cloudflare R2 object storage until the room
                expires, the message is deleted, or cleanup runs.
              </li>
              <li>
                <strong className="text-foreground">TempShare files:</strong>{" "}
                stored in private Cloudflare R2 storage for up to 7 days.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Data Deletion</h2>
            <Card>
              <CardHeader className="p-5 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2.5 text-base sm:text-lg">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
                    <FileX className="h-5 w-5" aria-hidden="true" />
                  </span>
                  Automatic cleanup
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 p-5 pt-0 text-sm leading-relaxed text-muted-foreground sm:p-6 sm:pt-0 sm:pl-[4.5rem]">
                <p>Data is removed when:</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>A room reaches its expiration time (1 hour, 24 hours, or 7 days).</li>
                  <li>A TempShare link reaches its 7-day expiration.</li>
                  <li>A message or file is deleted by its sender.</li>
                  <li>Abandoned uploads remain uncompleted for more than 2 hours.</li>
                </ul>
                <p>
                  Cleanup runs on a schedule rather than instantly, so expired
                  records and objects may remain briefly until the next cleanup
                  pass. Deleted messages have their content cleared immediately.
                </p>
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">No Account Required</h2>
            <Card>
              <CardHeader className="p-5 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2.5 text-base sm:text-lg">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <UserX className="h-5 w-5" aria-hidden="true" />
                  </span>
                  No personal information
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5 pt-0 text-sm leading-relaxed text-muted-foreground sm:p-6 sm:pt-0 sm:pl-[4.5rem]">
                We don&apos;t require sign-up, email, or a phone number. You can
                start chatting with just a nickname. Do not share sensitive
                personal information in rooms or file links.
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Local Storage</h2>
            <Card>
              <CardHeader className="p-5 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2.5 text-base sm:text-lg">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Lock className="h-5 w-5" aria-hidden="true" />
                  </span>
                  Stored on your device
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 p-5 pt-0 text-sm leading-relaxed text-muted-foreground sm:p-6 sm:pt-0 sm:pl-[4.5rem]">
                <p>
                  TempChat keeps a few values in your browser&apos;s local
                  storage instead of cookies:
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    <strong className="text-foreground">Room identity:</strong>{" "}
                    a temporary user ID and nickname for each room you join, so
                    reloading keeps you in the conversation.
                  </li>
                  <li>
                    <strong className="text-foreground">Preferences:</strong>{" "}
                    theme, compact mode, and sound settings.
                  </li>
                </ul>
                <p>
                  We do not use advertising cookies or third-party tracking
                  scripts. The room user ID is sent with API requests to verify
                  membership.
                </p>
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Service Providers</h2>
            <Card>
              <CardHeader className="p-5 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2.5 text-base sm:text-lg">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Cloud className="h-5 w-5" aria-hidden="true" />
                  </span>
                  Infrastructure
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5 pt-0 text-sm leading-relaxed text-muted-foreground sm:p-6 sm:pt-0 sm:pl-[4.5rem]">
                <p>
                  Messages, room metadata, and file records are stored in a
                  PostgreSQL database (Neon). File contents are stored in
                  Cloudflare R2 and delivered through short-lived signed URLs
                  generated by the app. These providers process data on our
                  behalf to operate the service.
                </p>
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Security &amp; Encryption</h2>
            <Card>
              <CardHeader className="p-5 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2.5 text-base sm:text-lg">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Database className="h-5 w-5" aria-hidden="true" />
                  </span>
                  Access model
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5 pt-0 text-sm leading-relaxed text-muted-foreground sm:p-6 sm:pt-0 sm:pl-[4.5rem]">
                <p>
                  Rooms and TempShare links are protected by unguessable codes
                  or IDs, not passwords. Conversations are not end-to-end
                  encrypted. Don&apos;t share room codes or links publicly if you
                  want to limit access.
                </p>
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3 border-t border-border/70 pt-6">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Contact</h2>
            <p className="break-words text-sm text-muted-foreground sm:text-base">
              For privacy concerns, contact us at{" "}
              <a
                href="mailto:privacy@tempchat.app"
                className="font-semibold text-primary hover:underline"
              >
                privacy@tempchat.app
              </a>
              .
            </p>
            <Link
              href="/"
              className="inline-flex min-h-10 items-center text-sm font-semibold text-primary hover:underline"
            >
              Back to TempChat
            </Link>
          </section>
        </div>
      </main>
    </div>
  );
}
