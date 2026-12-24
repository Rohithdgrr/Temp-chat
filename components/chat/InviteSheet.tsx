"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Check, Copy, Link2, Share2 } from "lucide-react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatCode } from "@/lib/code-generator";
import { toast } from "@/components/ui/toaster";

const QRCodeSVG = dynamic(
  () => import("qrcode.react").then((mod) => mod.QRCodeSVG),
  {
    ssr: false,
    loading: () => (
      <div className="h-[180px] w-[180px] animate-pulse rounded-lg bg-muted" aria-hidden="true" />
    ),
  }
);

export interface InviteSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roomCode: string;
  expiresAt: string;
}

type CopiedTarget = "code" | "link" | null;

function formatExpiry(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "the room expires";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function InviteSheet({ open, onOpenChange, roomCode, expiresAt }: InviteSheetProps) {
  const [copied, setCopied] = useState<CopiedTarget>(null);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const shareUrl = `${origin}/join?code=${roomCode}`;
  const canShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copy = async (target: Exclude<CopiedTarget, null>, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(target);
      window.setTimeout(() => setCopied((current) => (current === target ? null : current)), 1800);
      toast({
        title: target === "code" ? "Room code copied" : "Invite link copied",
        variant: "success",
      });
    } catch {
      toast({
        title: "Clipboard unavailable",
        description: target === "code" ? formatCode(roomCode) : shareUrl,
        variant: "destructive",
      });
    }
  };

  const shareNative = async () => {
    try {
      await navigator.share({
        title: `Join my TempChat room ${formatCode(roomCode)}`,
        text: `Join my temporary chat room. Code: ${formatCode(roomCode)}`,
        url: shareUrl,
      });
    } catch (error) {
      if ((error as { name?: string })?.name !== "AbortError") {
        toast({
          title: "Could not open share sheet",
          description: "Copy the link instead.",
          variant: "destructive",
        });
      }
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="auto">
        <SheetHeader>
          <SheetTitle>Invite people</SheetTitle>
          <SheetDescription>
            Anyone with this link and code can join until {formatExpiry(expiresAt)}.
          </SheetDescription>
        </SheetHeader>
        <SheetBody className="space-y-5">
          <div className="flex items-center justify-center gap-2">
            <span className="rounded-xl border border-border bg-muted px-4 py-3 font-mono text-2xl font-bold tracking-widest">
              {formatCode(roomCode)}
            </span>
            <button
              type="button"
              onClick={() => copy("code", roomCode)}
              aria-label={copied === "code" ? "Room code copied" : "Copy room code"}
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {copied === "code" ? (
                <Check className="h-5 w-5 text-primary" aria-hidden="true" />
              ) : (
                <Copy className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="rounded-2xl border border-border bg-white p-3">
              <QRCodeSVG
                value={shareUrl || "https://tempchat.app"}
                size={180}
                level="M"
                includeMargin
                bgColor="#ffffff"
                fgColor="#111827"
              />
            </div>
            <p className="text-xs text-muted-foreground">Scan with your phone camera</p>
          </div>

          <div>
            <label
              htmlFor="invite-link"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              Invite link
            </label>
            <div className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-background p-1 pl-3">
              <span id="invite-link" className="min-w-0 flex-1 break-all text-sm">
                {shareUrl}
              </span>
              <button
                type="button"
                onClick={() => copy("link", shareUrl)}
                aria-label={copied === "link" ? "Invite link copied" : "Copy invite link"}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {copied === "link" ? (
                  <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {canShare && (
            <button
              type="button"
              onClick={shareNative}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              Share invite
            </button>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

export default InviteSheet;
