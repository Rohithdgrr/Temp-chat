"use client";

import { memo, useState } from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import {
  Copy,
  Loader2,
  MoreHorizontal,
  Pin,
  PinOff,
  Reply,
  SmilePlus,
  Trash2,
} from "lucide-react";
import { AttachmentView } from "@/components/chat/attachments/AttachmentView";
import { EmojiPicker } from "@/components/chat/EmojiPicker";
import { MarkdownContent } from "@/components/chat/MarkdownContent";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";
import type { MessageDTO } from "@/types/message";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🎉"];

export interface MessageBubbleProps {
  message: MessageDTO;
  isOwn: boolean;
  showMeta: boolean;
  showAvatar: boolean;
  showTime: boolean;
  compact: boolean;
  currentUserId: string;
  senderNames: Record<string, string>;
  onReact: (message: MessageDTO, emoji: string) => void;
  onReply: (message: MessageDTO) => void;
  onPin: (message: MessageDTO) => void;
  onDelete: (message: MessageDTO) => Promise<boolean> | void;
  onJumpToMessage: (id: string) => void;
  onReveal: (message: MessageDTO) => void;
  onVote: (message: MessageDTO, optionId: string) => void;
}

function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function replyPreview(message: MessageDTO): string {
  if (message.attachment) return `📎 ${message.attachment.name}`;
  const text = message.content.trim();
  return text.length > 120 ? `${text.slice(0, 120)}…` : text || "Message";
}

export const MessageBubble = memo(function MessageBubble({
  message,
  isOwn,
  showMeta,
  showAvatar,
  showTime,
  compact,
  currentUserId,
  senderNames,
  onReact,
  onReply,
  onPin,
  onDelete,
  onJumpToMessage,
  onReveal,
  onVote,
}: MessageBubbleProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [reactPickerOpen, setReactPickerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [revealed, setRevealed] = useState(false);

  if (message.type === "system") {
    return (
      <div className="flex justify-center py-1.5">
        <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
          {message.content}
        </span>
      </div>
    );
  }

  const reactions = Object.entries(message.reactions ?? {}).filter(
    ([, bucket]) => bucket && bucket.count > 0
  );
  const attachment = message.attachment;
  const captionText = message.content.trim();
  const showCaption = !!attachment && captionText.length > 0 && captionText !== attachment.name;
  const needsReveal =
    message.isBlurred && !revealed && message.maxViews > 0 && message.viewCount < message.maxViews;
  const replyClass = isOwn
    ? "border-primary-foreground/25 bg-primary-foreground/10 text-primary-foreground"
    : "border-border bg-muted text-muted-foreground";

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(captionText);
      toast({ title: "Copied to clipboard", variant: "success" });
    } catch {
      toast({ title: "Clipboard unavailable", variant: "destructive" });
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      const ok = await onDelete(message);
      if (ok !== false) setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleReact = (emoji: string) => {
    onReact(message, emoji);
    setReactPickerOpen(false);
    setMenuOpen(false);
  };

  const renderPicker = () => (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={isOwn ? "end" : "start"}
        sideOffset={6}
        className="z-50 w-[min(320px,90vw)] rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-xl focus:outline-none"
      >
        <EmojiPicker onPick={handleReact} height={300} />
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );

  const renderContent = () => {
    if (needsReveal) {
      return (
        <button
          type="button"
          onClick={() => {
            setRevealed(true);
            onReveal(message);
          }}
          className="flex min-h-11 items-center gap-2 rounded-lg border border-current/25 px-3 py-2 text-sm font-medium"
        >
          Tap to reveal
          <span className="text-xs opacity-80">
            · {Math.max(0, message.maxViews - message.viewCount)} view
            {message.maxViews - message.viewCount === 1 ? "" : "s"} left
          </span>
        </button>
      );
    }

    return (
      <>
        {attachment && (
          <div className={cn("min-w-0", message.type === "voice" && "min-w-[220px]")}>
            <AttachmentView attachment={attachment} isVoice={message.type === "voice"} />
          </div>
        )}
        {showCaption && (
          <div className="mt-1.5 min-w-0">
            <MarkdownContent content={captionText} />
          </div>
        )}
        {!attachment && captionText && <MarkdownContent content={captionText} />}
        {message.pollOptions && message.pollOptions.length > 0 && (
          <div className="mt-1.5 space-y-1.5">
            {message.pollOptions.map((option) => {
              const total = message.pollOptions!.reduce((sum, item) => sum + item.votes, 0);
              const pct = total > 0 ? Math.round((option.votes / total) * 100) : 0;
              const voted =
                Array.isArray(option.voters) && option.voters.includes(currentUserId);
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onVote(message, option.id)}
                  className={cn(
                    "relative block min-h-10 w-full overflow-hidden rounded-lg border px-2.5 py-2 text-left text-xs transition-colors",
                    voted ? "border-current font-semibold" : "border-current/25"
                  )}
                  aria-pressed={voted}
                >
                  <span
                    className="absolute inset-y-0 left-0 bg-current/10"
                    style={{ width: `${pct}%` }}
                    aria-hidden="true"
                  />
                  <span className="relative flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate">{option.text}</span>
                    <span className="shrink-0 tabular-nums">
                      {option.votes} · {pct}%
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </>
    );
  };

  return (
    <DropdownMenuPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
      <div
        className={cn(
          "group flex w-full gap-2",
          isOwn ? "justify-end" : "justify-start",
          showMeta ? "pt-3" : compact ? "pt-0.5" : "pt-1"
        )}
        data-message-id={message.id}
      >
        {!isOwn &&
          (showAvatar ? (
            <div
              className="mt-4 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground"
              aria-hidden="true"
            >
              {initials(message.senderName)}
            </div>
          ) : (
            <div className="w-8 shrink-0" aria-hidden="true" />
          ))}
        <div
          className={cn(
            "flex min-w-0 max-w-[85%] flex-col sm:max-w-[70%]",
            isOwn ? "items-end" : "items-start"
          )}
        >
          {showMeta && !isOwn && (
            <div className="mb-0.5 truncate px-1 text-xs font-medium text-muted-foreground">
              {message.senderName}
            </div>
          )}
          <div className="relative min-w-0 max-w-full">
            <div
              className={cn(
                "relative min-w-0 max-w-full rounded-2xl px-3 py-2 text-sm",
                isOwn
                  ? "rounded-br-md bg-primary text-primary-foreground"
                  : "rounded-bl-md border border-border bg-card text-card-foreground",
                message.isPinned && "ring-1 ring-primary/50"
              )}
            >
              {message.replyToId && (
                <button
                  type="button"
                  onClick={() => onJumpToMessage(message.replyToId as string)}
                  className={cn(
                    "mb-1.5 flex w-full min-w-0 flex-col rounded-lg border px-2 py-1 text-left text-xs",
                    replyClass
                  )}
                >
                  <span className="truncate font-medium">
                    {message.replyTo ? message.replyTo.senderName : "Original message"}
                  </span>
                  <span className="truncate opacity-80">
                    {message.replyTo
                      ? replyPreview(message.replyTo as MessageDTO)
                      : "Original message unavailable"}
                  </span>
                </button>
              )}
              {renderContent()}
            </div>

            <div
              className={cn(
                "absolute top-0 hidden -translate-y-1/2 items-center gap-0.5 rounded-full border border-border bg-card p-0.5 text-foreground shadow-sm group-focus-within:opacity-100 group-hover:opacity-100 sm:flex sm:opacity-0",
                isOwn ? "right-2" : "left-2"
              )}
            >
              <button
                type="button"
                onClick={() => onReply(message)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Reply to message"
              >
                <Reply className="h-4 w-4" />
              </button>
              {reactions.length === 0 && (
                <PopoverPrimitive.Root open={reactPickerOpen} onOpenChange={setReactPickerOpen}>
                  <PopoverPrimitive.Trigger asChild>
                    <button
                      type="button"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Add reaction"
                    >
                      <SmilePlus className="h-4 w-4" />
                    </button>
                  </PopoverPrimitive.Trigger>
                  {renderPicker()}
                </PopoverPrimitive.Root>
              )}
              <button
                type="button"
                onClick={() => onPin(message)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={message.isPinned ? "Unpin message" : "Pin message"}
              >
                {message.isPinned ? (
                  <PinOff className="h-4 w-4" />
                ) : (
                  <Pin className="h-4 w-4" />
                )}
              </button>
              <DropdownMenuPrimitive.Trigger asChild>
                <button
                  type="button"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Message actions"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </DropdownMenuPrimitive.Trigger>
            </div>
          </div>

          {reactions.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {reactions.map(([emoji, bucket]) => {
                const active = bucket.users.includes(currentUserId);
                const names = bucket.users
                  .map((id) => senderNames[id] ?? "Someone")
                  .join(", ");
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onReact(message, emoji)}
                    aria-pressed={active}
                    title={names}
                    className={cn(
                      "inline-flex min-h-8 items-center gap-1 rounded-full border px-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-border bg-card text-foreground hover:bg-accent"
                    )}
                  >
                    <span>{emoji}</span>
                    <span className="tabular-nums">{bucket.count}</span>
                  </button>
                );
              })}
              <PopoverPrimitive.Root open={reactPickerOpen} onOpenChange={setReactPickerOpen}>
                <PopoverPrimitive.Trigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-8 min-w-8 items-center justify-center rounded-full border border-border bg-card px-2 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Add reaction"
                  >
                    <SmilePlus className="h-4 w-4" />
                  </button>
                </PopoverPrimitive.Trigger>
                {renderPicker()}
              </PopoverPrimitive.Root>
            </div>
          )}

          <div
            className={cn(
              "mt-0.5 flex items-center gap-1 px-1 text-[10px] text-muted-foreground",
              isOwn ? "justify-end" : "justify-start"
            )}
          >
            {showTime && (
              <time dateTime={message.createdAt} suppressHydrationWarning>
                {formatTime(message.createdAt)}
              </time>
            )}
            {message.isPinned && (
              <span className="inline-flex items-center gap-0.5" title="Pinned">
                <Pin className="h-3 w-3" aria-hidden="true" />
                <span className="sr-only">Pinned</span>
              </span>
            )}
            <DropdownMenuPrimitive.Trigger asChild>
              <button
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
                aria-label="Message actions"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </DropdownMenuPrimitive.Trigger>
          </div>
        </div>
      </div>

      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content
          align={isOwn ? "end" : "start"}
          sideOffset={6}
          className="z-50 min-w-48 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl focus:outline-none"
        >
          <div className="flex items-center justify-between gap-0.5 px-1 py-1">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleReact(emoji)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-lg hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`React with ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
          <DropdownMenuPrimitive.Separator className="my-1 h-px bg-border" />
          <MenuItem icon={<Reply className="h-4 w-4" />} onSelect={() => onReply(message)}>
            Reply
          </MenuItem>
          <MenuItem
            icon={message.isPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
            onSelect={() => onPin(message)}
          >
            {message.isPinned ? "Unpin" : "Pin"}
          </MenuItem>
          {captionText && (
            <MenuItem icon={<Copy className="h-4 w-4" />} onSelect={copyText}>
              Copy text
            </MenuItem>
          )}
          {isOwn && (
            <MenuItem
              icon={<Trash2 className="h-4 w-4" />}
              onSelect={() => setConfirmOpen(true)}
              destructive
            >
              Delete
            </MenuItem>
          )}
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Delete message?</DialogTitle>
            <DialogDescription>
              This removes the message for everyone in the room.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleting}
            >
              {deleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DropdownMenuPrimitive.Root>
  );
});

function MenuItem({
  children,
  icon,
  onSelect,
  destructive,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  onSelect: () => void;
  destructive?: boolean;
}) {
  return (
    <DropdownMenuPrimitive.Item
      onSelect={onSelect}
      className={cn(
        "flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-lg px-3 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        destructive && "text-destructive focus:text-destructive"
      )}
    >
      {icon}
      <span>{children}</span>
    </DropdownMenuPrimitive.Item>
  );
}
