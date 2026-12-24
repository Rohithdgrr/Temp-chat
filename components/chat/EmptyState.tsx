"use client";

import { useState } from "react";
import { Check, Copy, MessageSquarePlus, UserPlus } from "lucide-react";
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
    } catch {
      toast({
        title: "Clipboard unavailable",
        description: `Room code: ${formatCode(code)}`,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-12 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <MessageSquarePlus className="h-8 w-8" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold">Start the conversation</h2>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
        Send a message or invite someone with the room code.
      </p>
      <div className="mt-5 flex items-center gap-1 rounded-full border border-border bg-card p-1 pl-4">
        <span className="font-mono text-sm font-semibold tracking-wider">
          {formatCode(code)}
        </span>
        <button
          type="button"
          onClick={copyCode}
          aria-label={copied ? "Room code copied" : "Copy room code"}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {copied ? (
            <Check className="h-4 w-4 text-primary" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {onInvite && (
        <Button type="button" className="mt-4 h-11" onClick={onInvite}>
          <UserPlus className="mr-2 h-4 w-4" aria-hidden="true" />
          Invite people
        </Button>
      )}
    </div>
  );
}
