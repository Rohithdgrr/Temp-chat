"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { ChevronRight, Loader2, Pin, RefreshCw, UploadCloud, WifiOff } from "lucide-react";
import { ChatHeader } from "@/components/chat/ChatHeader";
import { ChatInput } from "@/components/chat/ChatInput";
import { JoinGate } from "@/components/chat/JoinGate";
import { MessageList, type JumpTarget } from "@/components/chat/MessageList";
import { UploadQueue } from "@/components/chat/UploadQueue";
import { toast } from "@/components/ui/toaster";
import { useChatActions } from "@/hooks/use-chat-actions";
import { useMobileViewport } from "@/hooks/use-mobile-viewport";
import { useRoomSync } from "@/hooks/use-room-sync";
import { useTimer } from "@/hooks/use-timer";
import { useUploadQueue } from "@/hooks/use-upload-queue";
import { clearRoomIdentity, getRoomIdentity, type RoomIdentity } from "@/lib/client/identity";
import { resolveTheme, saveSettings, useSettings } from "@/lib/client/settings";
import { playBeep } from "@/lib/client/sound";
import { cn } from "@/lib/utils";
import type { MessageDTO, PresenceUser } from "@/types/message";

const InviteSheet = dynamic(
  () => import("@/components/chat/InviteSheet").then((mod) => mod.InviteSheet),
  { ssr: false }
);
const FilePanel = dynamic(
  () => import("@/components/chat/FilePanel").then((mod) => mod.FilePanel),
  { ssr: false }
);
const SettingsPanel = dynamic(
  () => import("@/components/chat/SettingsPanel").then((mod) => mod.SettingsPanel),
  { ssr: false }
);
const ExportDialog = dynamic(
  () => import("@/components/chat/export-dialog").then((mod) => mod.ExportDialog),
  { ssr: false }
);

export interface ChatRoomProps {
  roomCode: string;
  expiresAt: string;
  initialMessages: MessageDTO[];
  initialCursor: string;
  initialHasMore?: boolean;
}

function messagePreview(message: MessageDTO): string {
  if (message.attachment) return `📎 ${message.attachment.name}`;
  const text = message.content.trim().replace(/\s+/g, " ");
  return text.length > 120 ? `${text.slice(0, 120)}…` : text || "Message";
}

function PinnedBanner({
  message,
  count,
  onJump,
}: {
  message: MessageDTO;
  count: number;
  onJump: (id: string) => void;
}) {
  return (
    <div className="shrink-0 border-b border-border/70 bg-card/85 px-2 py-1 backdrop-blur-md sm:px-4">
      <button
        type="button"
        onClick={() => onJump(message.id)}
        className="mx-auto flex min-h-10 w-full max-w-3xl min-w-0 items-center gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-3 text-left text-xs transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Jump to pinned message from ${message.senderName}`}
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <Pin className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="shrink-0 font-bold text-primary">
          Pinned{count > 1 ? ` (${count})` : ""}
        </span>
        <span className="min-w-0 flex-1 truncate text-muted-foreground">
          <span className="font-medium text-foreground/90">{message.senderName}:</span>{" "}
          {messagePreview(message)}
        </span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-primary/70" aria-hidden="true" />
      </button>
    </div>
  );
}

export function ChatRoom({
  roomCode,
  expiresAt,
  initialMessages,
  initialCursor,
  initialHasMore,
}: ChatRoomProps) {
  const router = useRouter();
  const settings = useSettings();
  useMobileViewport();

  const [identity, setIdentity] = useState<RoomIdentity | null | undefined>(undefined);
  const [replyTo, setReplyTo] = useState<MessageDTO | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [ended, setEnded] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [jumpTarget, setJumpTarget] = useState<JumpTarget | null>(null);
  const [finePointer, setFinePointer] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const shareHandledRef = useRef(false);
  const redirectedRef = useRef(false);
  const dragDepthRef = useRef(0);
  const lastSeenIdRef = useRef<string | null>(
    initialMessages.length > 0 ? initialMessages[initialMessages.length - 1].id : null
  );

  const expiryDate = useMemo(() => new Date(expiresAt), [expiresAt]);
  const timer = useTimer(expiryDate);

  useEffect(() => {
    setIdentity(getRoomIdentity(roomCode));
  }, [roomCode]);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setFinePointer(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  const handleExpired = useCallback(() => {
    setEnded(true);
  }, []);

  const handleNotFound = useCallback(() => {
    setNotFound(true);
  }, []);

  const handleForbidden = useCallback(() => {
    clearRoomIdentity(roomCode);
    setIdentity(null);
    setReplyTo(null);
    toast({
      title: "Session ended",
      description: "Join the room again to keep chatting.",
      variant: "destructive",
    });
  }, [roomCode]);

  const sync = useRoomSync({
    roomCode,
    userId: identity?.userId ?? null,
    initialMessages,
    initialCursor,
    initialHasMore,
    enabled: !!identity && !ended && !notFound,
    onExpired: handleExpired,
    onNotFound: handleNotFound,
    onForbidden: handleForbidden,
  });

  const {
    pending,
    sendText,
    retryText,
    dismissPending,
    toggleReaction,
    deleteMessage,
    togglePin,
    notifyTyping,
    leave,
    markViewed,
    vote,
  } = useChatActions({
    roomCode,
    userId: identity?.userId ?? "",
    userNickname: identity?.nickname ?? "",
    sync,
    onRoomEnded: handleExpired,
  });

  const applyMessage = sync.applyMessage;
  const handleUploadSent = useCallback(
    (_item: unknown, message: MessageDTO) => {
      applyMessage(message);
    },
    [applyMessage]
  );

  const uploadQueue = useUploadQueue({
    roomCode,
    userId: identity?.userId ?? null,
    onSent: handleUploadSent,
  });
  const {
    items: uploadItems,
    enqueue: enqueueUploads,
    cancel: cancelUpload,
    retry: retryUpload,
    dismiss: dismissUpload,
  } = uploadQueue;

  const handleJoined = useCallback((next: RoomIdentity) => {
    setIdentity(next);
  }, []);

  const effectiveExpiresAt = sync.room?.expiresAt ?? expiresAt;
  const isExpired =
    timer.isExpired || ended || sync.room?.status === "ended" || !Number.isFinite(expiryDate.getTime());

  useEffect(() => {
    if (!identity || shareHandledRef.current) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("share") !== "1") return;
    shareHandledRef.current = true;
    setInviteOpen(true);
    router.replace(`/chat/${roomCode}`);
  }, [identity, roomCode, router]);

  useEffect(() => {
    if (!isExpired || redirectedRef.current) return;
    redirectedRef.current = true;
    router.replace(`/ended?code=${encodeURIComponent(roomCode)}`);
  }, [isExpired, roomCode, router]);

  useEffect(() => {
    if (!replyTo) return;
    if (!sync.messages.some((message) => message.id === replyTo.id)) {
      setReplyTo(null);
    }
  }, [sync.messages, replyTo]);

  useEffect(() => {
    const latest = sync.messages[sync.messages.length - 1];
    if (!latest) return;
    if (lastSeenIdRef.current === null) {
      lastSeenIdRef.current = latest.id;
      return;
    }
    if (lastSeenIdRef.current === latest.id) return;
    lastSeenIdRef.current = latest.id;
    if (!settings.sound || !identity) return;
    if (latest.userId === identity.userId) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    playBeep();
  }, [sync.messages, settings.sound, identity]);

  const pushJump = useCallback((id: string) => {
    setJumpTarget((previous) => ({ id, seq: (previous?.seq ?? 0) + 1 }));
  }, []);

  const handleSendText = useCallback(
    (content: string) => {
      if (!identity) return;
      sendText(content, replyTo?.id ?? null);
      setReplyTo(null);
    },
    [identity, replyTo, sendText]
  );

  const handlePickFiles = useCallback(
    (files: File[]) => {
      if (!identity || files.length === 0) return;
      enqueueUploads(files.map((file) => ({ file, replyToId: replyTo?.id ?? null })));
      setReplyTo(null);
    },
    [identity, replyTo, enqueueUploads]
  );

  const handleSendVoice = useCallback(
    (file: File, durationMs: number) => {
      if (!identity) return;
      enqueueUploads([
        { file, durationMs, requestType: "voice", replyToId: replyTo?.id ?? null },
      ]);
      setReplyTo(null);
    },
    [identity, replyTo, enqueueUploads]
  );

  const handleReact = useCallback(
    (message: MessageDTO, emoji: string) => toggleReaction(message, emoji),
    [toggleReaction]
  );
  const handleReply = useCallback((message: MessageDTO) => setReplyTo(message), []);
  const handleDelete = useCallback(
    (message: MessageDTO) => deleteMessage(message),
    [deleteMessage]
  );
  const handlePin = useCallback(
    (message: MessageDTO) => togglePin(message),
    [togglePin]
  );
  const handleRetryPending = useCallback(
    (clientId: string) => retryText(clientId),
    [retryText]
  );
  const handleDismissPending = useCallback(
    (clientId: string) => dismissPending(clientId),
    [dismissPending]
  );
  const { loadOlder } = sync;
  const handleLoadOlder = useCallback(() => {
    void loadOlder();
  }, [loadOlder]);
  const handleReveal = useCallback(
    (message: MessageDTO) => {
      void markViewed(message.id);
    },
    [markViewed]
  );
  const handleVote = useCallback(
    (message: MessageDTO, optionId: string) => {
      void vote(message.id, optionId);
    },
    [vote]
  );
  const handleCancelReply = useCallback(() => setReplyTo(null), []);
  const handleLeave = useCallback(() => leave(), [leave]);
  const openInvite = useCallback(() => setInviteOpen(true), []);
  const openFiles = useCallback(() => setFilesOpen(true), []);
  const openExport = useCallback(() => setExportOpen(true), []);
  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeInvite = useCallback((open: boolean) => setInviteOpen(open), []);
  const closeFiles = useCallback(() => setFilesOpen(false), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const attachmentCount = useMemo(
    () => sync.messages.reduce((count, message) => count + (message.attachment ? 1 : 0), 0),
    [sync.messages]
  );

  const presenceUsers = useMemo<PresenceUser[]>(() => {
    if (!identity) return [];
    if (sync.users.length > 0) return sync.users;
    return [{ id: identity.userId, nickname: identity.nickname, lastTypingAt: null }];
  }, [sync.users, identity]);

  const latestPinned = useMemo(() => {
    const pinned = sync.messages.filter((message) => message.isPinned);
    if (pinned.length === 0) return null;
    return [...pinned].sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
    )[0];
  }, [sync.messages]);

  const pinnedCount = useMemo(
    () => sync.messages.reduce((count, message) => count + (message.isPinned ? 1 : 0), 0),
    [sync.messages]
  );

  const onDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    if (!finePointer) return;
    if (!Array.from(event.dataTransfer.types ?? []).includes("Files")) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setDragActive(true);
  };

  const onDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!finePointer) return;
    if (!Array.from(event.dataTransfer.types ?? []).includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const onDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    if (!finePointer) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragActive(false);
  };

  const onDrop = (event: React.DragEvent<HTMLDivElement>) => {
    if (!finePointer) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setDragActive(false);
    const files = Array.from(event.dataTransfer.files ?? []);
    if (files.length > 0) handlePickFiles(files);
  };

  if (identity === undefined) {
    return (
      <div
        className="bg-chat-canvas flex h-app items-center justify-center text-foreground"
        aria-busy="true"
        aria-label="Loading chat"
      >
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      </div>
    );
  }

  if (!identity) {
    return <JoinGate roomCode={roomCode} expiresAt={effectiveExpiresAt} onJoined={handleJoined} />;
  }

  if (isExpired) {
    return (
      <div className="bg-chat-canvas flex h-app flex-col items-center justify-center gap-3 p-6 text-center text-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
        <p className="text-base font-semibold" role="status">
          Room expired
        </p>
        <p className="text-sm text-muted-foreground">Redirecting you to the session summary…</p>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="bg-chat-canvas flex min-h-app items-center justify-center p-4 text-foreground">
        <div className="w-full max-w-sm rounded-3xl border border-border/80 bg-card p-6 text-center shadow-elevated">
          <h1 className="text-lg font-bold tracking-tight">Room not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This room may have expired or the link is invalid.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Link
              href="/create"
              className="primary-gradient inline-flex h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold text-white shadow-sm hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Create a room
            </Link>
            <Link
              href="/join"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Join with a code
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const statusText =
    sync.status === "online"
      ? "Connected"
      : sync.status === "reconnecting"
        ? "Reconnecting"
        : "Offline";
  const resolvedTheme = resolveTheme(settings.theme);

  return (
    <div
      className="bg-chat-canvas relative flex h-app flex-col overflow-hidden text-foreground"
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <ChatHeader
        roomCode={roomCode}
        expiresAt={effectiveExpiresAt}
        users={presenceUsers}
        connectionStatus={sync.status}
        attachmentCount={attachmentCount}
        onInvite={openInvite}
        onOpenFiles={openFiles}
        onExport={openExport}
        onSettings={openSettings}
        onLeave={handleLeave}
      />

      {latestPinned && (
        <PinnedBanner message={latestPinned} count={pinnedCount} onJump={pushJump} />
      )}

      {sync.status !== "online" && (
        <div
          aria-hidden="true"
          className={cn(
            "flex shrink-0 items-center justify-center gap-2 border-b border-border/70 px-3 py-1.5 text-xs font-medium backdrop-blur",
            sync.status === "offline"
              ? "bg-destructive/10 text-destructive"
              : "bg-amber-500/10 text-amber-700 dark:text-amber-300"
          )}
        >
          {sync.status === "offline" ? (
            <>
              <WifiOff className="h-3.5 w-3.5" />
              <span>You are offline. Messages will sync when you reconnect.</span>
            </>
          ) : (
            <>
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              <span>Reconnecting…</span>
            </>
          )}
        </div>
      )}

      <span className="sr-only" role="status" aria-live="polite">
        {statusText}
      </span>

      <MessageList
        roomCode={roomCode}
        messages={sync.messages}
        currentUserId={identity.userId}
        pending={pending}
        compact={settings.compact}
        hasMore={sync.hasMore}
        isLoadingOlder={sync.isLoadingOlder}
        typingUsers={sync.typingUsers}
        jumpTarget={jumpTarget}
        onInvite={openInvite}
        onLoadOlder={handleLoadOlder}
        onReact={handleReact}
        onReply={handleReply}
        onDelete={handleDelete}
        onPin={handlePin}
        onRetryPending={handleRetryPending}
        onDismissPending={handleDismissPending}
        onReveal={handleReveal}
        onVote={handleVote}
        onJumpToMessage={pushJump}
      />

      <UploadQueue
        items={uploadItems}
        onCancel={cancelUpload}
        onRetry={retryUpload}
        onDismiss={dismissUpload}
      />

      <ChatInput
        onSend={handleSendText}
        onTyping={notifyTyping}
        onPickFiles={handlePickFiles}
        onSendVoice={handleSendVoice}
        replyTo={replyTo}
        onCancelReply={handleCancelReply}
        disabled={isExpired}
        dark={resolvedTheme === "dark"}
      />

      {inviteOpen && (
        <InviteSheet
          open={inviteOpen}
          onOpenChange={closeInvite}
          roomCode={roomCode}
          expiresAt={effectiveExpiresAt}
        />
      )}
      {filesOpen && (
        <FilePanel
          open={filesOpen}
          onClose={closeFiles}
          messages={sync.messages}
          onJumpToMessage={pushJump}
        />
      )}
      {settingsOpen && (
        <SettingsPanel
          open={settingsOpen}
          onClose={closeSettings}
          settings={settings}
          onChange={saveSettings}
          roomCode={roomCode}
          expiresAt={effectiveExpiresAt}
        />
      )}
      {exportOpen && (
        <ExportDialog
          open={exportOpen}
          onOpenChange={setExportOpen}
          roomCode={roomCode}
          messageCount={sync.messages.length}
        />
      )}

      {dragActive && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-background/75 p-4 backdrop-blur-md">
          <div className="flex h-full w-full max-w-2xl flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-primary bg-card/90 text-center shadow-elevated">
            <span className="primary-gradient flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-glow">
              <UploadCloud className="h-8 w-8" aria-hidden="true" />
            </span>
            <div>
              <p className="text-lg font-bold tracking-tight">Drop files to send</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Up to 200 MB per file
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ChatRoom;
