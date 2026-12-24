import Link from "next/link";
import { Clock, MessageSquare } from "lucide-react";

export default function ChatNotFound() {
  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-background p-4 text-foreground">
      <div
        className="bg-hero-glow pointer-events-none fixed inset-0 opacity-70"
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-sm rounded-3xl border border-border/80 bg-card/95 p-7 text-center shadow-elevated backdrop-blur">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <MessageSquare className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold tracking-tight">Room not found or expired</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Double-check the room code, or start a new room if this one has already
          expired. Rooms are deleted automatically after their timer runs out.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href="/create"
            className="primary-gradient inline-flex h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold text-white shadow-glow transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Create a new room
          </Link>
          <Link
            href="/join"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            Join with a code
          </Link>
        </div>
      </div>
    </div>
  );
}
