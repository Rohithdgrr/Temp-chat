"use client";

import { Mic, Send, X } from "lucide-react";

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
    <div className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-2 py-1">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Cancel recording"
      >
        <X className="h-5 w-5" />
      </button>
      <span className="motion-safe:animate-pulse h-2.5 w-2.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
      <span className="tabular-nums text-sm font-medium" aria-live="off">
        {formatElapsed(elapsedMs)}
      </span>
      <span className="hidden text-xs text-muted-foreground xs:inline sm:inline">
        {remainingSeconds <= 30 ? `${remainingSeconds}s left` : "Recording…"}
      </span>
      <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
        <Mic className="h-4 w-4" aria-hidden="true" />
      </span>
      <button
        type="button"
        onClick={onSend}
        disabled={sending}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Send voice message"
      >
        <Send className="h-4 w-4" />
      </button>
    </div>
  );
}
