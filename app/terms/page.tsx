import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, FileText, Scale, Shield } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Terms of Service",
};

export default function TermsPage() {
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
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Terms
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Terms of Service
          </h1>
          <p className="mt-2 text-xs font-medium text-muted-foreground sm:text-sm">
            Last updated: December 24, 2026
          </p>
        </div>

        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Acceptance</h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              By using TempChat, you agree to these terms. If you don&apos;t
              agree, please don&apos;t use the service.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Temporary Nature</h2>
            <Card>
              <CardHeader className="p-5 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2.5 text-base sm:text-lg">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Shield className="h-5 w-5" aria-hidden="true" />
                  </span>
                  Ephemeral service
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 p-5 pt-0 text-sm leading-relaxed text-muted-foreground sm:p-6 sm:pt-0 sm:pl-[4.5rem]">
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
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Acceptable Use</h2>
            <Card className="border-amber-500/30 bg-amber-500/10">
              <CardHeader className="p-5 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2.5 text-base text-foreground sm:text-lg">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                  </span>
                  Prohibited activities
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5 pt-0 text-sm leading-relaxed text-muted-foreground sm:p-6 sm:pt-0 sm:pl-[4.5rem]">
                <p className="font-medium text-foreground">Don&apos;t use TempChat for:</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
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
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">File Sharing</h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Files shared in rooms and through TempShare are subject to the
              same expiration rules as messages. Each file must be 200 MB or
              smaller. You are responsible for the files you upload and confirm
              that you have the right to share them. Malicious files and
              content that violates these terms may be removed without notice.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Disclaimer</h2>
            <Card>
              <CardHeader className="p-5 pb-2 sm:p-6 sm:pb-3">
                <CardTitle className="flex items-center gap-2.5 text-base sm:text-lg">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Scale className="h-5 w-5" aria-hidden="true" />
                  </span>
                  As-is service
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5 pt-0 text-sm leading-relaxed text-muted-foreground sm:p-6 sm:pt-0 sm:pl-[4.5rem]">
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
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Changes</h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              We may update these terms. Continued use after changes means
              accepting the updated terms.
            </p>
          </section>

          <section className="space-y-3 border-t border-border/70 pt-6">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Contact</h2>
            <p className="break-words text-sm text-muted-foreground sm:text-base">
              Questions? Contact us at{" "}
              <a
                href="mailto:legal@tempchat.app"
                className="font-semibold text-primary hover:underline"
              >
                legal@tempchat.app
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
