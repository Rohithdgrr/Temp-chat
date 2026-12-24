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
      <div className="h-[180px] w-[180px] animate-pulse rounded-xl bg-muted" aria-hidden="true" />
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
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-border/80 bg-muted/40 p-3">
            <span className="flex-1 text-center font-mono text-2xl font-bold tracking-[0.18em] text-foreground">
              {formatCode(roomCode)}
            </span>
            <button
              type="button"
              onClick={() => copy("code", roomCode)}
              aria-label={copied === "code" ? "Room code copied" : "Copy room code"}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-card text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {copied === "code" ? (
                <Check className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="flex flex-col items-center gap-2.5">
            <div className="rounded-2xl border border-border/80 bg-white p-3.5 shadow-soft">
              <QRCodeSVG
                value={shareUrl || "https://tempchat.app"}
                size={180}
                level="M"
                includeMargin
                bgColor="#ffffff"
                fgColor="#0f172a"
              />
            </div>
            <p className="text-xs font-medium text-muted-foreground">
              Scan with your phone camera to join
            </p>
          </div>

          <div>
            <label
              htmlFor="invite-link"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              Invite link
            </label>
            <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-border/80 bg-muted/45 p-1.5 pl-3.5">
              <span
                id="invite-link"
                className="min-w-0 flex-1 select-all truncate font-mono text-xs text-foreground"
              >
                {shareUrl}
              </span>
              <button
                type="button"
                onClick={() => copy("link", shareUrl)}
                aria-label={copied === "link" ? "Invite link copied" : "Copy invite link"}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {copied === "link" ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          {canShare && (
            <button
              type="button"
              onClick={shareNative}
              className="primary-gradient inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-glow transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
