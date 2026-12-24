"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Loader2, RotateCcw, X } from "lucide-react";
import { EmptyState } from "@/components/chat/EmptyState";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { useStickyScroll } from "@/hooks/use-sticky-scroll";
import { cn } from "@/lib/utils";
import type { PendingText } from "@/hooks/use-chat-actions";
import type { MessageDTO, PresenceUser } from "@/types/message";

export interface JumpTarget {
  id: string;
  seq: number;
}

export interface MessageListProps {
  roomCode: string;
  messages: MessageDTO[];
  currentUserId: string;
  pending: PendingText[];
  compact: boolean;
  hasMore: boolean;
  isLoadingOlder: boolean;
  typingUsers: PresenceUser[];
  jumpTarget: JumpTarget | null;
  onInvite: () => void;
  onLoadOlder: () => void;
  onReact: (message: MessageDTO, emoji: string) => void;
  onReply: (message: MessageDTO) => void;
  onDelete: (message: MessageDTO) => Promise<boolean>;
  onPin: (message: MessageDTO) => void;
  onRetryPending: (clientId: string) => void;
  onDismissPending: (clientId: string) => void;
  onReveal: (message: MessageDTO) => void;
  onVote: (message: MessageDTO, optionId: string) => void;
  onJumpToMessage: (id: string) => void;
}

const GROUP_WINDOW_MS = 5 * 60 * 1000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function dayLabel(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const today = startOfDay(new Date());
  const target = startOfDay(date);
  const diffDays = Math.round((today - target) / 86_400_000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  }).format(date);
}

function canGroupTogether(prev: MessageDTO, next: MessageDTO): boolean {
  if (prev.type === "system" || next.type === "system") return false;
  if (prev.userId !== next.userId) return false;
  const prevTime = Date.parse(prev.createdAt);
  const nextTime = Date.parse(next.createdAt);
  if (!Number.isFinite(prevTime) || !Number.isFinite(nextTime)) return false;
  if (startOfDay(new Date(prevTime)) !== startOfDay(new Date(nextTime))) return false;
  return Math.abs(nextTime - prevTime) <= GROUP_WINDOW_MS;
}

function typingLabel(users: PresenceUser[]): string {
  const names = users.map((user) => user.nickname).filter(Boolean);
  if (names.length === 0) return "Someone is typing…";
  if (names.length === 1) return `${names[0]} is typing…`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing…`;
  return `${names[0]} and ${names.length - 1} others are typing…`;
}

export const MessageList = memo(function MessageList({
  roomCode,
  messages,
  currentUserId,
  pending,
  compact,
  hasMore,
  isLoadingOlder,
  typingUsers,
  jumpTarget,
  onInvite,
  onLoadOlder,
  onReact,
  onReply,
  onDelete,
  onPin,
  onRetryPending,
  onDismissPending,
  onReveal,
  onVote,
  onJumpToMessage,
}: MessageListProps) {
  const { containerRef, isAtBottom, unreadCount, scrollToBottom, handleScroll } =
    useStickyScroll({ messages, currentUserId });
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const senderNames = useMemo(() => {
    const names: Record<string, string> = {};
    for (const message of messages) {
      if (message.userId) names[message.userId] = message.senderName;
    }
    return names;
  }, [messages]);

  useEffect(() => {
    if (!jumpTarget) return;
    const root = containerRef.current;
    if (!root) return;
    const target = root.querySelector<HTMLElement>(
      `[data-message-id="${jumpTarget.id}"]`
    );
    if (!target) return;
    const targetTop =
      target.getBoundingClientRect().top -
      root.getBoundingClientRect().top +
      root.scrollTop -
      root.clientHeight / 2 +
      target.clientHeight / 2;
    root.scrollTo({ top: Math.max(0, targetTop), behavior: "auto" });
    setHighlightedId(jumpTarget.id);
    const timeout = window.setTimeout(() => setHighlightedId(null), 1600);
    return () => window.clearTimeout(timeout);
  }, [jumpTarget, containerRef]);

  useEffect(() => {
    if (unreadCount <= 0 || messages.length === 0) return;
    const latest = messages[messages.length - 1];
    if (!latest || latest.userId === currentUserId) return;
    const preview = latest.content.trim().slice(0, 80) || "sent an attachment";
    setAnnouncement(`${latest.senderName}: ${preview}`);
  }, [unreadCount, messages, currentUserId]);

  const isEmpty = messages.length === 0 && pending.length === 0;

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        role="log"
        aria-label="Messages"
        aria-live="off"
        className="h-full overflow-y-auto overscroll-contain px-3 py-4 sm:px-5"
      >
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col">
          {hasMore && (
            <div className="flex justify-center pb-4 pt-1">
              <button
                type="button"
                onClick={onLoadOlder}
                disabled={isLoadingOlder}
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border/80 bg-card/90 px-4 text-xs font-semibold text-muted-foreground shadow-sm backdrop-blur transition-all hover:border-primary/40 hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              >
                {isLoadingOlder ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
                ) : (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {isLoadingOlder ? "Loading earlier messages…" : "Load earlier messages"}
              </button>
            </div>
          )}

          {isEmpty ? (
            <div className="flex-1">
              <EmptyState code={roomCode} onInvite={onInvite} />
            </div>
          ) : (
            <div className="flex flex-col pb-2">
              {messages.map((message, index) => {
                const prev = index > 0 ? messages[index - 1] : null;
                const next = index < messages.length - 1 ? messages[index + 1] : null;
                const prevDay = prev ? dayLabel(prev.createdAt) : null;
                const currentDay = dayLabel(message.createdAt);
                const showDay = !prev || prevDay !== currentDay;
                const isOwn = !!message.userId && message.userId === currentUserId;
                const sameAsPrev = !!prev && canGroupTogether(prev, message);
                const sameAsNext = !!next && canGroupTogether(message, next);
                const isSystem = message.type === "system";

                return (
                  <div key={message.id} className="contents">
                    {showDay && currentDay && (
                      <div className="flex items-center gap-3 py-4">
                        <span className="h-px flex-1 bg-border/80" aria-hidden="true" />
                        <span className="rounded-full border border-border/70 bg-card/90 px-3 py-1 text-[11px] font-semibold tracking-wide text-muted-foreground shadow-sm backdrop-blur">
                          {currentDay}
                        </span>
                        <span className="h-px flex-1 bg-border/80" aria-hidden="true" />
                      </div>
                    )}
                    <div
                      className={cn(
                        "rounded-2xl transition-all duration-300",
                        highlightedId === message.id &&
                          "bg-primary/10 px-1 ring-2 ring-primary/40"
                      )}
                    >
                      <MessageBubble
                        message={message}
                        isOwn={isOwn}
                        showMeta={!isSystem && !isOwn && !sameAsPrev}
                        showAvatar={!isSystem && !isOwn && !sameAsPrev}
                        showTime={!isSystem && !sameAsNext}
                        compact={compact}
                        currentUserId={currentUserId}
                        senderNames={senderNames}
                        onReact={onReact}
                        onReply={onReply}
                        onPin={onPin}
                        onDelete={onDelete}
                        onJumpToMessage={onJumpToMessage}
                        onReveal={onReveal}
                        onVote={onVote}
                      />
                    </div>
                  </div>
                );
              })}

              {pending.map((item) => (
                <div
                  key={`pending-${item.clientId}`}
                  className="flex w-full justify-end pt-1.5"
                  data-pending-id={item.clientId}
                >
                  <div className="flex max-w-[85%] flex-col items-end sm:max-w-[70%]">
                    <div className="primary-gradient max-w-full whitespace-pre-wrap break-words rounded-2xl rounded-br-md px-3.5 py-2 text-sm text-white opacity-90 shadow-sm">
                      {item.content}
                    </div>
                    {item.status === "sending" ? (
                      <span className="mt-1 inline-flex items-center gap-1 px-1 text-[10px] font-medium text-muted-foreground">
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                        Sending…
                      </span>
                    ) : (
                      <span className="mt-1 inline-flex flex-wrap items-center justify-end gap-1 px-1 text-[11px] text-destructive">
                        <span className="max-w-full truncate font-medium" title={item.error}>
                          Failed{item.error ? ` · ${item.error}` : ""}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRetryPending(item.clientId)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-primary/10 px-2 font-semibold text-primary hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          Retry
                        </button>
                        <button
                          type="button"
                          onClick={() => onDismissPending(item.clientId)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 font-medium text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                          Dismiss
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {typingUsers.length > 0 && (
            <div className="flex w-full justify-start pt-2" aria-live="polite">
              <div className="flex max-w-[85%] items-center gap-2 rounded-2xl rounded-bl-md border border-border/80 bg-card/95 px-3.5 py-2 text-xs font-medium text-muted-foreground shadow-sm">
                <span className="flex items-center gap-1" aria-hidden="true">
                  <span className="motion-safe:animate-bounce h-1.5 w-1.5 rounded-full bg-primary/70 [animation-delay:-0.2s]" />
                  <span className="motion-safe:animate-bounce h-1.5 w-1.5 rounded-full bg-primary/70 [animation-delay:-0.1s]" />
                  <span className="motion-safe:animate-bounce h-1.5 w-1.5 rounded-full bg-primary/70" />
                </span>
                <span>{typingLabel(typingUsers)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>

      {unreadCount > 0 && !isAtBottom && (
        <button
          type="button"
          onClick={() => scrollToBottom("smooth")}
          className="primary-gradient absolute bottom-3 left-1/2 z-10 inline-flex min-h-10 -translate-x-1/2 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white shadow-glow transition-transform hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
          {unreadCount} new message{unreadCount === 1 ? "" : "s"}
        </button>
      )}
    </div>
  );
});
