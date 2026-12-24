"use client";

import { Send, X } from "lucide-react";

function formatElapsed(ms: number): string {
  const total = Math.floor(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

interface VoiceRecorderBarProps {
  elapsedMs: number;
  onCancel: () => void;
  onSend: () => void;
  sending?: boolean;
  maxMs?: number;
}

export function VoiceRecorderBar({
  elapsedMs,
  onCancel,
  onSend,
  sending = false,
  maxMs = 300_000,
}: VoiceRecorderBarProps) {
  const remaining = Math.max(0, maxMs - elapsedMs);
  const remainingSeconds = Math.ceil(remaining / 1000);
  return (
    <div className="flex min-h-10 w-full items-center gap-2 rounded-xl bg-destructive/10 px-1.5 py-0.5">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Cancel recording"
      >
        <X className="h-4 w-4" />
      </button>

      <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
        <span className="motion-safe:animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-destructive" />
      </span>

      <span className="font-mono text-sm font-bold tabular-nums text-foreground" aria-live="off">
        {formatElapsed(elapsedMs)}
      </span>

      <div className="flex h-5 flex-1 items-center gap-0.5 px-2" aria-hidden="true">
        {[0, 0.15, 0.3, 0.1, 0.45, 0.25, 0.05, 0.35].map((delay, idx) => (
          <span
            key={idx}
            className="motion-safe:animate-eq-bar h-full w-1 rounded-full bg-destructive/65"
            style={{ animationDelay: `${delay}s` }}
          />
        ))}
      </div>

      <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
        {remainingSeconds <= 30 ? `${remainingSeconds}s left` : "Recording…"}
      </span>

      <button
        type="button"
        onClick={onSend}
        disabled={sending}
        className="primary-gradient inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Send voice message"
      >
        <Send className="h-4 w-4" />
      </button>
    </div>
  );
}
