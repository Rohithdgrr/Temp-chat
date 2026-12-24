import type { Metadata } from "next";
import Link from "next/link";
import { Cloud, Database, FileX, Lock, UserX } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
        <h1 className="text-2xl font-bold sm:text-3xl">Privacy Policy</h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Last updated: December 24, 2026
        </p>

        <div className="mt-6 space-y-8 sm:mt-8">
          <section className="space-y-3">
            <h2 className="text-lg font-semibold sm:text-xl">Data Collection</h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              TempChat is designed with privacy in mind. We collect only what is
              needed to run temporary rooms and file links:
            </p>
            <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground sm:pl-6 sm:text-base">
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
            <h2 className="text-lg font-semibold sm:text-xl">Data Deletion</h2>
            <Card>
              <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <FileX
                    className="h-5 w-5 shrink-0 text-destructive"
                    aria-hidden="true"
                  />
                  Automatic cleanup
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 p-4 pt-0 text-sm text-muted-foreground sm:p-6 sm:pt-0 sm:text-base">
                <p>Data is removed when:</p>
                <ul className="list-disc space-y-1 pl-5 sm:pl-6">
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
            <h2 className="text-lg font-semibold sm:text-xl">No Account Required</h2>
            <Card>
              <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <UserX
                    className="h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  No personal information
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 text-sm text-muted-foreground sm:p-6 sm:pt-0 sm:text-base">
                We don&apos;t require sign-up, email, or a phone number. You can
                start chatting with just a nickname. Do not share sensitive
                personal information in rooms or file links.
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold sm:text-xl">Local Storage</h2>
            <Card>
              <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <Lock
                    className="h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  Stored on your device
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 p-4 pt-0 text-sm text-muted-foreground sm:p-6 sm:pt-0 sm:text-base">
                <p>
                  TempChat keeps a few values in your browser&apos;s local
                  storage instead of cookies:
                </p>
                <ul className="list-disc space-y-1 pl-5 sm:pl-6">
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
            <h2 className="text-lg font-semibold sm:text-xl">Service Providers</h2>
            <Card>
              <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <Cloud
                    className="h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  Infrastructure</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 p-4 pt-0 text-sm text-muted-foreground sm:p-6 sm:pt-0 sm:text-base">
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
            <h2 className="text-lg font-semibold sm:text-xl">Security &amp; Encryption</h2>
            <Card>
              <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <Database
                    className="h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  Access model
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 text-sm text-muted-foreground sm:p-6 sm:pt-0 sm:text-base">
                <p>
                  Rooms and TempShare links are protected by unguessable codes
                  or IDs, not passwords. Conversations are not end-to-end
                  encrypted. Don&apos;t share room codes or links publicly if you
                  want to limit access.
                </p>
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold sm:text-xl">Contact</h2>
            <p className="break-words text-sm text-muted-foreground sm:text-base">
              For privacy concerns, contact us at{" "}
              <a
                href="mailto:privacy@tempchat.app"
                className="font-medium text-primary hover:underline"
              >
                privacy@tempchat.app
              </a>
              .
            </p>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
            >
              Back to TempChat
            </Link>
          </section>
        </div>
      </main>
    </div>
  );
}
