import Link from "next/link";
import {
  Clock,
  Download,
  HelpCircle,
  MessageSquare,
  Mic,
  RefreshCw,
  Shield,
  Upload,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Help Center",
};

const FAQS = [
  {
    icon: MessageSquare,
    title: "How do I create a chat room?",
    tint: "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300",
    body: (
      <ol className="list-decimal space-y-1.5 pl-5">
        <li>Click &quot;Start New Chat&quot; on the homepage.</li>
        <li>Optionally enter your name.</li>
        <li>Choose how long the room should last and how many people can join.</li>
        <li>Click &quot;Create Room&quot; — you land in the chat immediately.</li>
        <li>
          Use the invite sheet that opens automatically to share the code,
          link, or QR code.
        </li>
      </ol>
    ),
  },
  {
    icon: Clock,
    title: "How long do rooms last?",
    tint: "bg-amber-500/10 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300",
    body: (
      <>
        <p>You choose when creating a room:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <strong className="text-foreground">1 Hour:</strong> quick discussions
          </li>
          <li>
            <strong className="text-foreground">24 Hours:</strong> day-long collaboration
          </li>
          <li>
            <strong className="text-foreground">7 Days:</strong> extended projects
          </li>
        </ul>
        <p className="mt-3">
          A countdown is always visible in the chat header. When the room
          expires, it closes and its messages and files are removed by
          scheduled cleanup.
        </p>
      </>
    ),
  },
  {
    icon: Upload,
    title: "What kinds of files can I send?",
    tint: "bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300",
    body: (
      <>
        <p>
          Any file type up to <strong className="text-foreground">200 MB</strong> per file:
          photos, videos, audio, PDFs, documents, archives, and arbitrary binaries. Uploads go
          directly from your browser to private Cloudflare R2 storage with
          progress, cancel, and retry controls.
        </p>
        <p className="mt-3">
          Images, video, audio, PDFs, and plain text can be previewed or played
          inline. Every file can be downloaded with its original filename.
          Files are removed when the room expires or the message is deleted.
        </p>
      </>
    ),
  },
  {
    icon: Mic,
    title: "How do voice notes work?",
    tint: "bg-violet-500/10 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300",
    body: (
      <p>
        Tap the microphone button in the composer to record a voice note of up
        to <strong className="text-foreground">5 minutes</strong>. You can cancel and discard
        the recording before sending. Recipients can play voice notes inline. If your browser
        blocks microphone access, the composer offers an option to upload an
        audio file instead.
      </p>
    ),
  },
  {
    icon: RefreshCw,
    title: "How quickly do new messages appear?",
    tint: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300",
    body: (
      <p>
        The chat checks for updates about every 1.5 seconds while the tab is
        visible, and slows down in the background. If your connection drops,
        you&apos;ll see a status indicator; messages are caught up
        automatically when you reconnect and nothing is lost or duplicated.
      </p>
    ),
  },
  {
    icon: Shield,
    title: "Is TempChat private?",
    tint: "bg-rose-500/10 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300",
    body: (
      <>
        <ul className="list-disc space-y-1 pl-5">
          <li>No account, email, or phone number is required.</li>
          <li>Messages and files are deleted when the room expires and cleanup runs.</li>
          <li>
            Anyone with the room code or link can join, so share it only with
            people you trust.
          </li>
          <li>No advertising trackers.</li>
        </ul>
        <p className="mt-3">
          Conversations are not end-to-end encrypted; the server and database
          can read message content to deliver and store it.
        </p>
      </>
    ),
  },
  {
    icon: Download,
    title: "Can I export my chat?",
    tint: "bg-teal-500/10 text-teal-600 dark:bg-teal-400/15 dark:text-teal-300",
    body: (
      <p>
        Yes. Open the room menu and choose <strong className="text-foreground">Export chat</strong> to
        download the conversation as JSON or plain text before the room
        expires. Shared files can be downloaded individually from the chat or
        the file panel. Exporting does not create a ZIP archive.
      </p>
    ),
  },
  {
    icon: Upload,
    title: "What is TempShare?",
    tint: "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300",
    body: (
      <p>
        TempShare is a standalone file link tool at{" "}
        <Link href="/share" className="font-semibold text-primary hover:underline">
          /share
        </Link>
        . Choose any file up to 200 MB and get a link like{" "}
        <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
          /s/&lt;id&gt;
        </code>{" "}
        with a QR code. TempShare links expire automatically after 7 days.
        Files are stored privately and cannot be browsed or listed.
      </p>
    ),
  },
  {
    icon: MessageSquare,
    title: "Can I use TempChat on my phone?",
    tint: "bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300",
    body: (
      <p>
        Yes. The layout is designed to work from 320 px wide upward, with
        touch-friendly buttons, bottom sheets, safe-area padding, and a
        keyboard-aware composer. You can also enable dark mode, compact
        message spacing, and notification sounds in Settings.
      </p>
    ),
  },
];

export default function HelpPage() {
  return (
    <div className="relative min-h-dvh bg-background text-foreground">
      <div
        className="bg-hero-glow pointer-events-none fixed inset-x-0 top-0 h-80 opacity-75"
        aria-hidden="true"
      />
      <SiteHeader />
      <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8 text-center sm:mb-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-card/80 px-3 py-1 text-xs font-semibold text-primary shadow-sm backdrop-blur">
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Help Center
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            How can we help?
          </h1>
          <p className="mx-auto mt-2.5 max-w-xl text-sm text-muted-foreground sm:text-base">
            Quick answers about rooms, files, voice notes, privacy, and TempShare.
          </p>
        </div>

        <div className="grid gap-4 sm:gap-5">
          {FAQS.map((item) => {
            const Icon = item.icon;
            return (
              <Card
                key={item.title}
                className="transition-colors hover:border-primary/25"
              >
                <CardHeader className="p-5 pb-2.5 sm:p-6 sm:pb-3">
                  <CardTitle className="flex items-center gap-3 text-base sm:text-lg">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.tint}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 break-words">{item.title}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="break-words p-5 pt-0 text-sm leading-relaxed text-muted-foreground sm:p-6 sm:pt-0 sm:pl-[4.5rem]">
                  {item.body}
                </CardContent>
              </Card>
            );
          })}

          <Card className="border-primary/20 bg-primary/5">
            <CardHeader className="p-5 pb-2 sm:p-6 sm:pb-3">
              <CardTitle className="flex items-center gap-2.5 text-base sm:text-lg">
                <HelpCircle className="h-5 w-5 text-primary" aria-hidden="true" />
                Still need help?
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-0 text-sm text-muted-foreground sm:p-6 sm:pt-0">
              <p className="break-words">
                Contact us at{" "}
                <a
                  href="mailto:help@tempchat.app"
                  className="font-semibold text-primary hover:underline"
                >
                  help@tempchat.app
                </a>{" "}
                with your question.
              </p>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
                <Link
                  href="/"
                  className="inline-flex min-h-10 items-center text-sm font-semibold text-primary hover:underline"
                >
                  Back to TempChat
                </Link>
                <Link
                  href="/share"
                  className="inline-flex min-h-10 items-center text-sm font-semibold text-primary hover:underline"
                >
                  Open TempShare
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
