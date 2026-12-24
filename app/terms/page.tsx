import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, Scale, Shield } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Terms of Service",
};

export default function TermsPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
        <h1 className="text-2xl font-bold sm:text-3xl">Terms of Service</h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Last updated: December 24, 2026
        </p>

        <div className="mt-6 space-y-8 sm:mt-8">
          <section className="space-y-3">
            <h2 className="text-lg font-semibold sm:text-xl">Acceptance</h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              By using TempChat, you agree to these terms. If you don&apos;t
              agree, please don&apos;t use the service.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold sm:text-xl">Temporary Nature</h2>
            <Card>
              <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <Shield
                    className="h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  Ephemeral service
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 p-4 pt-0 text-sm text-muted-foreground sm:p-6 sm:pt-0 sm:text-base">
                <p>
                  Rooms are temporary and close automatically at the expiration
                  time you choose (1 hour, 24 hours, or 7 days). TempShare links
                  expire after 7 days.
                </p>
                <p>
                  Expired rooms, messages, and files are deleted on a scheduled
                  cleanup pass, and deleted messages have their content cleared
                  immediately. Messaging, file storage, and cleanup are provided
                  on a best-effort basis.
                </p>
                <p>
                  <strong className="text-foreground">Important:</strong> We
                  cannot recover deleted data. Export important conversations
                  and download files you want to keep before expiration.
                </p>
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold sm:text-xl">Acceptable Use</h2>
            <Card className="border-amber-500/30 bg-amber-500/10">
              <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-foreground sm:text-lg">
                  <AlertTriangle
                    className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  Prohibited activities
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 text-sm text-muted-foreground sm:p-6 sm:pt-0 sm:text-base">
                <p className="text-foreground">Don&apos;t use TempChat for:</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 sm:pl-6">
                  <li>Illegal activities or harassment</li>
                  <li>Sharing malicious files or software</li>
                  <li>Spam or unsolicited messages</li>
                  <li>Impersonating others</li>
                  <li>Content that violates others&apos; rights</li>
                </ul>
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold sm:text-xl">File Sharing</h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              Files shared in rooms and through TempShare are subject to the
              same expiration rules as messages. Each file must be 200 MB or
              smaller. You are responsible for the files you upload and confirm
              that you have the right to share them. Malicious files and
              content that violates these terms may be removed without notice.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold sm:text-xl">Disclaimer</h2>
            <Card>
              <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                  <Scale
                    className="h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  As-is service
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 text-sm text-muted-foreground sm:p-6 sm:pt-0 sm:text-base">
                <p>
                  TempChat is provided &quot;as is&quot; without warranties. We
                  don&apos;t guarantee uninterrupted service or that data will
                  always be available before expiration. To the extent permitted
                  by law, we are not liable for lost messages, files, or data.
                </p>
              </CardContent>
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold sm:text-xl">Changes</h2>
            <p className="text-sm text-muted-foreground sm:text-base">
              We may update these terms. Continued use after changes means
              accepting the updated terms.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold sm:text-xl">Contact</h2>
            <p className="break-words text-sm text-muted-foreground sm:text-base">
              Questions? Contact us at{" "}
              <a
                href="mailto:legal@tempchat.app"
                className="font-medium text-primary hover:underline"
              >
                legal@tempchat.app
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
