"use client";

import { useMemo, useState } from "react";
import { Check, Clock, Copy, UserPlus, Users } from "lucide-react";
import { ChatMenu } from "@/components/chat/ChatMenu";
import { useTimer } from "@/hooks/use-timer";
import { formatCode } from "@/lib/code-generator";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/toaster";
import type { SyncStatus } from "@/hooks/use-room-sync";
import type { PresenceUser } from "@/types/message";

export interface ChatHeaderProps {
  roomCode: string;
  expiresAt: string;
  users: PresenceUser[];
  connectionStatus: SyncStatus;
  attachmentCount: number;
  onInvite: () => void;
  onOpenFiles: () => void;
  onExport: () => void;
  onSettings: () => void;
  onLeave: () => Promise<void> | void;
}

function compactDuration(seconds: number): string {
  if (seconds <= 0) return "Ended";
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours < 24) return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours > 0 ? `${days}d ${remainingHours}h` : `${days}d`;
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

export function ChatHeader({
  roomCode,
  expiresAt,
  users,
  connectionStatus,
  attachmentCount,
  onInvite,
  onOpenFiles,
  onExport,
  onSettings,
  onLeave,
}: ChatHeaderProps) {
  const expiryDate = useMemo(() => new Date(expiresAt), [expiresAt]);
  const { timeLeft, isExpiringSoon } = useTimer(expiryDate);
  const [copied, setCopied] = useState(false);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      toast({ title: "Room code copied", variant: "success" });
    } catch {
      toast({
        title: "Clipboard unavailable",
        description: `Room code: ${formatCode(roomCode)}`,
        variant: "destructive",
      });
    }
  };

  const visibleUsers = users.slice(0, 3);
  const statusLabel =
    connectionStatus === "online"
      ? "Connected"
      : connectionStatus === "reconnecting"
        ? "Reconnecting…"
        : "Offline";

  return (
    <header className="safe-top z-30 flex h-14 shrink-0 items-center justify-between gap-0.5 border-b border-border bg-card/95 px-1 backdrop-blur sm:gap-2 sm:px-4">
      <div className="flex min-w-0 items-center gap-0.5 sm:gap-2">
        <button
          type="button"
          onClick={copyCode}
          aria-label="Copy room code"
          className="inline-flex h-11 min-w-0 items-center gap-1 rounded-xl px-1.5 font-mono text-[13px] font-semibold tracking-wide transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-1.5 sm:px-2 sm:text-sm"
        >
          <span className="truncate">{formatCode(roomCode)}</span>
          {copied ? (
            <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          )}
        </button>
        <span
          className={cn(
            "inline-flex h-11 shrink-0 items-center gap-0.5 px-0.5 text-[11px] tabular-nums sm:gap-1 sm:px-1 sm:text-xs",
            isExpiringSoon ? "text-destructive" : "text-muted-foreground"
          )}
          title={`Room expires in ${compactDuration(timeLeft)}`}
        >
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span suppressHydrationWarning>{compactDuration(timeLeft)}</span>
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
        <span
          className="inline-flex h-11 w-4 shrink-0 items-center justify-center sm:w-5"
          title={statusLabel}
        >
          <span
            className={cn(
              "h-2 w-2 rounded-full",
              connectionStatus === "online"
                ? "bg-emerald-500"
                : connectionStatus === "reconnecting"
                  ? "motion-safe:animate-pulse bg-amber-500"
                  : "bg-destructive"
            )}
            aria-hidden="true"
          />
          <span className="sr-only">{statusLabel}</span>
        </span>

        <div
          className="hidden items-center sm:flex"
          title={`${users.length} active participant${users.length === 1 ? "" : "s"}`}
          aria-label={`${users.length} active participant${users.length === 1 ? "" : "s"}`}
        >
          <div className="flex -space-x-2">
            {visibleUsers.map((user) => (
              <span
                key={user.id}
                className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-semibold text-muted-foreground"
                title={user.nickname}
              >
                {initials(user.nickname)}
              </span>
            ))}
          </div>
          <span className="ml-1.5 inline-flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {users.length}
          </span>
        </div>

        <span
          className="inline-flex h-11 items-center gap-1 px-0.5 text-[11px] tabular-nums text-muted-foreground sm:hidden"
          aria-label={`${users.length} active participant${users.length === 1 ? "" : "s"}`}
        >
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          {users.length}
        </span>

        <button
          type="button"
          onClick={onInvite}
          aria-label="Invite people"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:w-auto sm:px-3"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Invite</span>
        </button>

        <ChatMenu
          attachmentCount={attachmentCount}
          onInvite={onInvite}
          onOpenFiles={onOpenFiles}
          onExport={onExport}
          onSettings={onSettings}
          onLeave={onLeave}
        />
      </div>
    </header>
  );
}
