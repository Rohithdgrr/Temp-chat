import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DatabaseZap } from "lucide-react";
import { ChatRoom } from "@/components/chat/ChatRoom";
import { formatCode, normalizeCode } from "@/lib/code-generator";
import { loadRoomBootstrap } from "@/lib/rooms/bootstrap";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: { code: string } }) {
  return {
    title: `Chat ${formatCode(params.code)}`,
    robots: { index: false, follow: false },
  };
}

function ServiceUnavailable() {
  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-background p-4 text-foreground">
      <div
        className="bg-hero-glow pointer-events-none fixed inset-0 opacity-70"
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-sm rounded-3xl border border-border/80 bg-card/95 p-7 text-center shadow-elevated backdrop-blur">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <DatabaseZap className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold tracking-tight">
          Chat is temporarily unavailable
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The database is not configured yet. If you run this instance, add{" "}
          <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
            DATABASE_URL
          </code>{" "}
          and restart the server.
        </p>
        <Link
          href="/"
          className="primary-gradient mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold text-white shadow-glow transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}

export default async function ChatCodePage({
  params,
}: {
  params: { code: string };
}) {
  const result = await loadRoomBootstrap(params.code);

  if (result.status === "not_configured") {
    return <ServiceUnavailable />;
  }

  if (result.status === "not_found") {
    notFound();
  }

  if (result.status === "expired") {
    redirect(`/ended?code=${encodeURIComponent(normalizeCode(params.code))}`);
  }

  return (
    <ChatRoom
      roomCode={result.room.code}
      expiresAt={result.room.expiresAt}
      initialMessages={result.messages}
      initialCursor={result.cursor}
      initialHasMore={result.hasMore}
    />
  );
}
