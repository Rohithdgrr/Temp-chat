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
    <div className="flex min-h-dvh items-center justify-center bg-background p-4 text-foreground">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
          <DatabaseZap className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-semibold">Chat is temporarily unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The database is not configured yet. If you run this instance, add{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">DATABASE_URL</code> and
          restart the server.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
