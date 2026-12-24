import Link from "next/link";
import {
  ArrowRight,
  Clock,
  FileUp,
  Mic,
  RefreshCw,
  Shield,
  Smile,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SiteHeader } from "@/components/site-header";

const FEATURES = [
  {
    icon: FileUp,
    title: "Any file, up to 200 MB",
    description:
      "Photos, video, audio, PDFs, archives, or any other file type upload straight to private storage with real progress.",
  },
  {
    icon: Mic,
    title: "Voice notes",
    description:
      "Record and send voice messages right from the composer, up to five minutes long, and play them inline.",
  },
  {
    icon: Smile,
    title: "Replies, reactions & pins",
    description:
      "Keep conversations organized with threaded replies, emoji reactions, and pinned messages.",
  },
  {
    icon: RefreshCw,
    title: "Fast, reliable sync",
    description:
      "New messages, reactions, and presence arrive within a couple of seconds and catch up automatically after going offline.",
  },
  {
    icon: Shield,
    title: "Private by default",
    description:
      "No signup or email required. Files live in private Cloudflare R2 storage and are only reachable through the room.",
  },
  {
    icon: Clock,
    title: "Rooms that expire",
    description:
      "Choose 1 hour, 24 hours, or 7 days. When the timer runs out, the room closes and its data is cleaned up.",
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

export default function Home() {
  return (
    <div className="min-h-dvh overflow-x-hidden bg-background text-foreground">
      <SiteHeader />

      <main>
        <section className="relative overflow-hidden border-b border-border">
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary/10 via-background to-background"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-6xl px-4 py-14 text-center sm:py-24">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary sm:text-sm">
              No signup required
            </span>
            <h1 className="mx-auto mt-5 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Chat instantly.{" "}
              <span className="text-primary">No signup. No hassle.</span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:mt-6 sm:text-lg">
              Create a temporary room, share the code or link, and talk with
              anyone. Messages and files disappear when the room expires.
            </p>
            <div className="mx-auto mt-8 flex max-w-md flex-col justify-center gap-3 sm:max-w-none sm:flex-row">
              <Button
                asChild
                size="lg"
                className="h-12 w-full text-base sm:w-auto sm:px-8"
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
                className="h-12 w-full text-base sm:w-auto sm:px-8"
              >
                <Link href="/join">Join with Code</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pt-10 sm:pt-14">
          <Card className="border-primary/20 bg-primary text-primary-foreground shadow-sm">
            <CardContent className="flex flex-col items-center gap-5 p-6 text-center sm:flex-row sm:p-8 sm:text-left">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary-foreground/15">
                <Upload className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold sm:text-2xl">
                  Need to send a file instead?
                </h2>
                <p className="mt-1 text-sm text-primary-foreground/85 sm:text-base">
                  TempShare gives you a private link for any file up to 200 MB.
                  No login, and links expire after 7 days.
                </p>
              </div>
              <Button
                asChild
                size="lg"
                className="h-12 w-full shrink-0 bg-background text-foreground hover:bg-background/90 sm:w-auto"
              >
                <Link href="/share">
                  <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
                  Share a file
                </Link>
              </Button>
            </CardContent>
          </Card>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:py-20">
          <div className="text-center">
            <h2 className="text-2xl font-bold sm:text-3xl">
              Everything you need for a quick chat
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
              Built for fast, temporary conversations that clean up after
              themselves.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card key={feature.title} className="h-full">
                  <CardContent className="p-5">
                    <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-semibold">
                      {feature.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        <section className="border-y border-border bg-muted/40">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:py-20">
            <div className="text-center">
              <h2 className="text-2xl font-bold sm:text-3xl">How it works</h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
                Get started in seconds. No sign-up required.
              </p>
            </div>

            <ol className="mt-8 grid gap-6 sm:mt-12 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, index) => (
                <li key={step.title} className="text-center">
                  <span className="mx-auto mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {index + 1}
                  </span>
                  <h3 className="font-semibold">{step.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {step.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 text-center sm:py-20">
          <h2 className="text-2xl font-bold sm:text-3xl">Ready to chat?</h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground sm:text-base">
            No account needed. Just an instant, temporary room you can share
            with anyone.
          </p>
          <div className="mx-auto mt-7 flex max-w-md flex-col justify-center gap-3 sm:max-w-none sm:flex-row">
            <Button asChild size="lg" className="h-12 w-full text-base sm:w-auto sm:px-8">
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
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-8 sm:flex-row sm:justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Upload className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>TempChat</span>
          </div>
          <nav
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-muted-foreground"
            aria-label="Footer"
          >
            <Link href="/share" className="min-h-11 inline-flex items-center hover:text-foreground">
              TempShare
            </Link>
            <Link href="/help" className="min-h-11 inline-flex items-center hover:text-foreground">
              Help
            </Link>
            <Link href="/privacy" className="min-h-11 inline-flex items-center hover:text-foreground">
              Privacy
            </Link>
            <Link href="/terms" className="min-h-11 inline-flex items-center hover:text-foreground">
              Terms
            </Link>
          </nav>
        </div>
        <p className="px-4 pb-6 text-center text-xs text-muted-foreground">
          Built for temporary, private conversations.
        </p>
      </footer>
    </div>
  );
}
