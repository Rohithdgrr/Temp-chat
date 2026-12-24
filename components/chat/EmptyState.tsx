"use client";

import { useState } from "react";
import { Check, Copy, FileUp, MessageSquarePlus, Mic, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCode } from "@/lib/code-generator";
import { toast } from "@/components/ui/toaster";

interface EmptyStateProps {
  code: string;
  onInvite?: () => void;
}

export function EmptyState({ code, onInvite }: EmptyStateProps) {
  const [copied, setCopied] = useState(false);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      toast({ title: "Room code copied", variant: "success" });
    } catch {
      toast({
        title: "Clipboard unavailable",
        description: `Room code: ${formatCode(code)}`,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-10 text-center">
      <div className="w-full max-w-sm rounded-3xl border border-border/80 bg-card/90 p-7 shadow-soft backdrop-blur">
        <div className="primary-gradient mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-glow">
          <MessageSquarePlus className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-bold tracking-tight">Start the conversation</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          Share the room code below or send an invite link so others can join in
          one tap.
        </p>

        <div className="mt-5 inline-flex items-center gap-1.5 rounded-2xl border border-border/80 bg-muted/50 p-1.5 pl-4">
          <span className="font-mono text-base font-bold tracking-widest text-foreground">
            {formatCode(code)}
          </span>
          <button
            type="button"
            onClick={copyCode}
            aria-label={copied ? "Room code copied" : "Copy room code"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {onInvite && (
          <Button
            type="button"
            className="primary-gradient mt-5 h-11 w-full border-0 text-white shadow-glow hover:opacity-95"
            onClick={onInvite}
          >
            <UserPlus className="mr-2 h-4 w-4" aria-hidden="true" />
            Invite people
          </Button>
        )}

        <div className="mt-5 flex items-center justify-center gap-4 border-t border-border/60 pt-4 text-[11px] font-medium text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <FileUp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Drop files up to 200 MB
          </span>
          <span className="inline-flex items-center gap-1">
            <Mic className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Voice notes
          </span>
        </div>
      </div>
    </div>
  );
}
