"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Clock, Copy, UserPlus, Users } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ChatMenu } from "@/components/chat/ChatMenu";
import { useTimer } from "@/hooks/use-timer";
import { getSenderPalette } from "@/lib/client/avatar";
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
    <header className="safe-top z-30 flex h-16 shrink-0 items-center justify-between gap-1 border-b border-border/75 bg-card/85 px-2 shadow-sm backdrop-blur-xl sm:gap-2 sm:px-4">
      <div className="flex min-w-0 items-center gap-1 sm:gap-2">
        <Link
          href="/"
          className="hidden shrink-0 rounded-lg transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
          aria-label="TempChat Home"
          title="TempChat Home"
        >
          <BrandMark size="sm" />
        </Link>

        <button
          type="button"
          onClick={copyCode}
          aria-label="Copy room code"
          className="inline-flex h-10 min-w-0 items-center gap-1.5 rounded-xl border border-border/80 bg-muted/50 px-2.5 font-mono text-[13px] font-bold tracking-wider transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3 sm:text-sm"
        >
          <span className="truncate">{formatCode(roomCode)}</span>
          {copied ? (
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          )}
        </button>

        <span
          className={cn(
            "inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2 font-mono text-[11px] font-medium tabular-nums sm:px-2.5 sm:text-xs",
            isExpiringSoon
              ? "bg-destructive/10 text-destructive ring-1 ring-destructive/20"
              : "bg-muted/60 text-muted-foreground"
          )}
          title={`Room expires in ${compactDuration(timeLeft)}`}
        >
          <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          <span suppressHydrationWarning>{compactDuration(timeLeft)}</span>
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <span
          className="inline-flex h-10 w-5 shrink-0 items-center justify-center"
          title={statusLabel}
        >
          <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
            {connectionStatus === "online" && (
              <span className="motion-safe:animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            )}
            <span
              className={cn(
                "relative inline-flex h-2.5 w-2.5 rounded-full",
                connectionStatus === "online"
                  ? "bg-emerald-500"
                  : connectionStatus === "reconnecting"
                    ? "motion-safe:animate-pulse bg-amber-500"
                    : "bg-destructive"
              )}
            />
          </span>
          <span className="sr-only">{statusLabel}</span>
        </span>

        <div
          className="hidden items-center sm:flex"
          title={`${users.length} active participant${users.length === 1 ? "" : "s"}`}
          aria-label={`${users.length} active participant${users.length === 1 ? "" : "s"}`}
        >
          <div className="flex -space-x-1.5">
            {visibleUsers.map((user) => {
              const palette = getSenderPalette(user.nickname || user.id);
              return (
                <span
                  key={user.id}
                  className={cn(
                    "relative flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold shadow-sm ring-2 ring-card",
                    palette.avatar
                  )}
                  title={user.nickname}
                >
                  {initials(user.nickname)}
                </span>
              );
            })}
          </div>
          <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-muted/60 px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
            <Users className="h-3 w-3" aria-hidden="true" />
            {users.length}
          </span>
        </div>

        <span
          className="inline-flex h-8 items-center gap-1 rounded-full bg-muted/60 px-2 text-[11px] font-medium tabular-nums text-muted-foreground sm:hidden"
          aria-label={`${users.length} active participant${users.length === 1 ? "" : "s"}`}
        >
          <Users className="h-3 w-3" aria-hidden="true" />
          {users.length}
        </span>

        <button
          type="button"
          onClick={onInvite}
          aria-label="Invite people"
          className="primary-gradient inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-white shadow-sm transition-all hover:opacity-95 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:w-auto sm:px-3.5"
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
