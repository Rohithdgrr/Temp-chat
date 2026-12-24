import Link from "next/link";
import {
  ArrowRight,
  Clock,
  FileText,
  FileUp,
  Link2,
  Mic,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Smile,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const FEATURES = [
  {
    icon: FileUp,
    title: "Any file, up to 200 MB",
    description:
      "Photos, video, audio, PDFs, archives, or any other file type upload straight to private storage with real progress.",
    tint: "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300",
  },
  {
    icon: Mic,
    title: "Voice notes",
    description:
      "Record and send voice messages right from the composer, up to five minutes long, and play them inline.",
    tint: "bg-violet-500/10 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300",
  },
  {
    icon: Smile,
    title: "Replies, reactions & pins",
    description:
      "Keep conversations organized with threaded replies, emoji reactions, markdown formatting, and pinned messages.",
    tint: "bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300",
  },
  {
    icon: RefreshCw,
    title: "Fast, reliable sync",
    description:
      "New messages, reactions, and presence arrive within a couple of seconds and catch up automatically after going offline.",
    tint: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300",
  },
  {
    icon: Shield,
    title: "Private by default",
    description:
      "No signup or email required. Files live in private Cloudflare R2 storage and are only reachable through the room.",
    tint: "bg-amber-500/10 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300",
  },
  {
    icon: Clock,
    title: "Rooms that expire",
    description:
      "Choose 1 hour, 24 hours, or 7 days. When the timer runs out, the room closes and its data is cleaned up.",
    tint: "bg-rose-500/10 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300",
  },
];

const STEPS = [
  {
    title: "Create a room",
    description: "Pick a name, duration, and participant limit.",
  },
  {
    title: "Share the code",
    description: "Send the code, link, or QR from the invite sheet.",
  },
  {
    title: "Chat & share files",
    description: "They join instantly with one tap — no account needed.",
  },
  {
    title: "Export before expiry",
    description: "Save the conversation as JSON or plain text.",
  },
];

function HeroChatPreview() {
  return (
    <div
      className="relative mx-auto mt-12 w-full max-w-2xl animate-fade-up sm:mt-16"
      aria-hidden="true"
    >
      <div
        className="pointer-events-none absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-primary/20 via-violet-500/15 to-sky-400/15 opacity-70 blur-2xl"
      />
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-card/95 text-left shadow-elevated backdrop-blur">
        {/* Mock Chat Header */}
        <div className="flex items-center justify-between border-b border-border/70 bg-card px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-muted/60 px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-foreground">
              K7M-4P2
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-muted/60 px-2 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
              <Clock className="h-3 w-3" />
              23h 48m
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="motion-safe:animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <div className="flex -space-x-1.5">
              <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-[9px] font-bold text-indigo-700 ring-2 ring-card dark:bg-indigo-950 dark:text-indigo-200">
                AK
              </span>
              <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-[9px] font-bold text-emerald-700 ring-2 ring-card dark:bg-emerald-950 dark:text-emerald-200">
                MR
              </span>
              <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-[9px] font-bold text-amber-800 ring-2 ring-card dark:bg-amber-950 dark:text-amber-200">
                SL
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium tabular-nums text-muted-foreground">
              <Users className="h-3 w-3" />3
            </span>
          </div>
        </div>

        {/* Mock Messages */}
        <div className="bg-chat-canvas space-y-3 p-4 sm:p-5">
          <div className="flex items-end gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-[10px] font-bold text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-200">
              AK
            </span>
            <div className="max-w-[82%] space-y-1">
              <span className="px-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                Aisha
              </span>
              <div className="rounded-2xl rounded-bl-md border border-border/80 bg-card px-3.5 py-2 text-xs leading-relaxed text-card-foreground shadow-sm sm:text-[13px]">
                Dropped the final deck here — no login needed, room auto-clears tomorrow.
              </div>
              <div className="flex w-fit items-center gap-2.5 rounded-xl border border-border/80 bg-card px-3 py-2 shadow-sm">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">
                    Launch-Deck-v4.pdf
                  </p>
                  <p className="text-[10px] text-muted-foreground">PDF · 14.2 MB</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <div className="flex max-w-[80%] flex-col items-end gap-1">
              <div className="primary-gradient rounded-2xl rounded-br-md px-3.5 py-2 text-xs leading-relaxed text-white shadow-sm sm:text-[13px]">
                Got it! Looks super crisp 🚀
              </div>
              <div className="flex items-center gap-1 px-1">
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                  👍 2
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-foreground">
                  🔥 1
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-[10px] font-bold text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-200">
              MR
            </span>
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-border/80 bg-card px-3 py-2 text-[11px] text-muted-foreground shadow-sm">
              <span className="flex items-center gap-0.5">
                <span className="motion-safe:animate-bounce h-1.5 w-1.5 rounded-full bg-muted-foreground/70 [animation-delay:-0.2s]" />
                <span className="motion-safe:animate-bounce h-1.5 w-1.5 rounded-full bg-muted-foreground/70 [animation-delay:-0.1s]" />
                <span className="motion-safe:animate-bounce h-1.5 w-1.5 rounded-full bg-muted-foreground/70" />
              </span>
              <span>Mateo is typing…</span>
            </div>
          </div>
        </div>

        {/* Mock Composer */}
        <div className="flex items-center gap-2 border-t border-border/70 bg-card px-3 py-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground">
            <Plus className="h-4 w-4" />
          </span>
          <div className="flex-1 rounded-xl border border-border/80 bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
            Type a message…
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
            <Send className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />

      <main>
        <section className="relative overflow-hidden border-b border-border/70">
          <div
            className="bg-hero-glow pointer-events-none absolute inset-0"
            aria-hidden="true"
          />
          <div
            className="bg-grid-pattern pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_20%,#000_40%,transparent_100%)]"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-12 text-center sm:px-6 sm:pb-24 sm:pt-20">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-card/80 px-3.5 py-1.5 text-xs font-semibold text-primary shadow-sm backdrop-blur sm:text-sm">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              No signup. No tracking. Auto-expiring.
            </span>

            <h1 className="mx-auto mt-6 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl lg:leading-[1.08]">
              Chat instantly.{" "}
              <span className="text-gradient">Leave nothing behind.</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Spin up a temporary room in one click, share a 6-character code or
              QR link, and exchange messages, voice notes, and files up to
              200 MB. Everything expires cleanly when the timer ends.
            </p>

            <div className="mx-auto mt-8 flex max-w-md flex-col justify-center gap-3 sm:max-w-none sm:flex-row">
              <Button
                asChild
                size="lg"
                className="primary-gradient h-12 w-full border-0 text-base text-white shadow-glow hover:opacity-95 sm:w-auto sm:px-8"
              >
                <Link href="/create">
                  Start New Chat
                  <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 w-full bg-card/90 text-base backdrop-blur sm:w-auto sm:px-8"
              >
                <Link href="/join">Join with Code</Link>
              </Button>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                Private R2 storage
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileUp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Up to 200 MB per file
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                1h, 24h, or 7-day rooms
              </span>
            </div>

            <HeroChatPreview />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 sm:pt-16">
          <div className="relative overflow-hidden rounded-3xl border border-indigo-400/25 bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 p-6 text-white shadow-elevated sm:p-10">
            <div
              className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-indigo-500/30 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-16 left-10 h-48 w-48 rounded-full bg-violet-500/25 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative flex flex-col items-center gap-6 text-center lg:flex-row lg:justify-between lg:text-left">
              <div className="flex flex-col items-center gap-5 sm:flex-row lg:max-w-xl">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 backdrop-blur">
                  <Upload className="h-7 w-7 text-indigo-200" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
                    TempShare
                  </span>
                  <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">
                    Need to send a file instead?
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-indigo-100/80 sm:text-base">
                    Drop any file up to 200 MB to get a private download link
                    and QR code. No login, auto-deleted after 7 days.
                  </p>
                </div>
              </div>

              <div className="flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
                <div
                  className="hidden items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 font-mono text-xs text-indigo-100 backdrop-blur xl:flex"
                  aria-hidden="true"
                >
                  <Link2 className="h-3.5 w-3.5 text-indigo-300" />
                  <span>tempchat.app/s/8f3a9c</span>
                </div>
                <Button
                  asChild
                  size="lg"
                  className="h-12 w-full shrink-0 bg-white text-slate-900 shadow-lg hover:bg-indigo-50 sm:w-auto sm:px-7"
                >
                  <Link href="/share">
                    <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
                    Share a file
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-primary">
              Built for speed
            </span>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-4xl">
              Everything you need for a quick chat
            </h2>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              Full-featured ephemeral conversations that look crisp on every
              screen and clean up after themselves.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card
                  key={feature.title}
                  className="group h-full transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-elevated"
                >
                  <CardContent className="p-6">
                    <span
                      className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${feature.tint}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-bold tracking-tight">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        <section className="border-y border-border/70 bg-muted/35">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
            <div className="mx-auto max-w-xl text-center">
              <span className="text-xs font-bold uppercase tracking-widest text-primary">
                Simple flow
              </span>
              <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-4xl">
                How it works
              </h2>
              <p className="mt-3 text-sm text-muted-foreground sm:text-base">
                Get started in seconds. No sign-up, passwords, or downloads.
              </p>
            </div>

            <ol className="relative mt-10 grid gap-6 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4">
              <div
                className="pointer-events-none absolute left-[12.5%] right-[12.5%] top-6 hidden h-px bg-gradient-to-r from-transparent via-border to-transparent lg:block"
                aria-hidden="true"
              />
              {STEPS.map((step, index) => (
                <li
                  key={step.title}
                  className="relative flex flex-col items-center rounded-2xl border border-border/70 bg-card/80 p-5 text-center shadow-sm backdrop-blur"
                >
                  <span className="primary-gradient mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl font-mono text-sm font-bold text-white shadow-sm">
                    0{index + 1}
                  </span>
                  <h3 className="text-base font-bold tracking-tight">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {step.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="relative overflow-hidden px-4 py-16 text-center sm:px-6 sm:py-24">
          <div
            className="bg-hero-glow pointer-events-none absolute inset-0 opacity-70"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-2xl rounded-3xl border border-border/80 bg-card/90 p-8 shadow-elevated backdrop-blur sm:p-12">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to start a conversation?
            </h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              No account needed. Just an instant, temporary room you can share
              with anyone in seconds.
            </p>
            <div className="mx-auto mt-8 flex max-w-md flex-col justify-center gap-3 sm:max-w-none sm:flex-row">
              <Button
                asChild
                size="lg"
                className="primary-gradient h-12 w-full border-0 text-base text-white shadow-glow hover:opacity-95 sm:w-auto sm:px-8"
              >
                <Link href="/create">
                  Create Your Room
                  <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 w-full text-base sm:w-auto sm:px-8"
              >
                <Link href="/join">I have a code</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 bg-card/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-8 sm:flex-row sm:justify-between sm:px-6">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
            <BrandMark size="sm" />
            <span>TempChat</span>
          </div>
          <nav
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm font-medium text-muted-foreground"
            aria-label="Footer"
          >
            <Link
              href="/share"
              className="inline-flex min-h-10 items-center transition-colors hover:text-foreground"
            >
              TempShare
            </Link>
            <Link
              href="/help"
              className="inline-flex min-h-10 items-center transition-colors hover:text-foreground"
            >
              Help
            </Link>
            <Link
              href="/privacy"
              className="inline-flex min-h-10 items-center transition-colors hover:text-foreground"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="inline-flex min-h-10 items-center transition-colors hover:text-foreground"
            >
              Terms
            </Link>
          </nav>
        </div>
        <p className="px-4 pb-8 text-center text-xs text-muted-foreground">
          Built for temporary, private conversations.
        </p>
      </footer>
    </div>
  );
}
