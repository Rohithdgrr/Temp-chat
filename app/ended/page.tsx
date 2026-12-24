"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle,
  Download,
  FileJson,
  FileText,
  Home,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toaster";
import { formatCode, isValidCode, normalizeCode } from "@/lib/code-generator";

interface SessionStats {
  messageCount: number;
  fileCount: number;
}

function EndedContent() {
  const searchParams = useSearchParams();
  const rawCode = searchParams.get("code") ?? "";
  const code = normalizeCode(rawCode);
  const validCode = isValidCode(code);

  const [stats, setStats] = useState<SessionStats | null>(null);
  const [loading, setLoading] = useState(validCode);
  const [exporting, setExporting] = useState<"json" | "txt" | null>(null);

  useEffect(() => {
    if (!validCode) {
      setLoading(false);
      setStats(null);
      return;
    }
    let active = true;
    setLoading(true);
    fetch(`/api/rooms/${encodeURIComponent(code)}/messages`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : data?.messages;
        if (Array.isArray(list)) {
          setStats({
            messageCount: list.length,
            fileCount: list.filter(
              (message: { attachment?: unknown; type?: string }) =>
                Boolean(message?.attachment) || message?.type === "file"
            ).length,
          });
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code, validCode]);

  const handleExport = async (format: "json" | "txt") => {
    if (!validCode || exporting) return;
    setExporting(format);
    try {
      const response = await fetch(
        `/api/rooms/${encodeURIComponent(code)}/export`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ format }),
        }
      );
      if (!response.ok) throw new Error("Export failed");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `tempchat-${code}.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(anchor);
      toast({ title: "Chat exported", variant: "success" });
    } catch {
      toast({
        title: "Failed to export chat",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col bg-background text-foreground">
      <div
        className="bg-hero-glow pointer-events-none fixed inset-0"
        aria-hidden="true"
      />
      <div
        className="bg-dot-pattern pointer-events-none fixed inset-0 opacity-55 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_30%,#000_30%,transparent_100%)]"
        aria-hidden="true"
      />

      <header className="safe-top relative z-10 mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border/70 bg-card/80 px-3 text-sm font-medium text-muted-foreground shadow-sm backdrop-blur transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Home
        </Link>
        <Link
          href="/"
          className="hidden items-center gap-2 font-bold tracking-tight sm:inline-flex"
        >
          <BrandMark size="sm" />
          <span>TempChat</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-2">
        <Card className="w-full max-w-md overflow-hidden rounded-3xl border-border/80 bg-card/95 shadow-elevated backdrop-blur">
          <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-primary" aria-hidden="true" />
          <CardHeader className="space-y-3 px-6 pb-3 pt-7 text-center sm:px-7">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300">
              <CheckCircle className="h-8 w-8" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <CardTitle className="text-2xl tracking-tight">Session Ended</CardTitle>
              <CardDescription>This chat room is now closed.</CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-5 px-6 pb-7 pt-2 sm:px-7">
            <div className="text-center">
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Room Code
              </p>
              <span className="inline-flex rounded-xl border border-border/80 bg-muted/60 px-4 py-1.5 font-mono text-lg font-bold tracking-widest text-foreground">
                {validCode ? formatCode(code) : "------"}
              </span>
            </div>

            {loading ? (
              <div className="flex justify-center py-2">
                <Loader2
                  className="h-6 w-6 animate-spin text-muted-foreground"
                  aria-label="Loading session summary"
                />
              </div>
            ) : stats ? (
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-2xl border border-border/80 bg-muted/40 p-3.5">
                  <MessageSquare
                    className="mx-auto mb-1.5 h-5 w-5 text-primary"
                    aria-hidden="true"
                  />
                  <p className="font-mono text-2xl font-bold tabular-nums">
                    {stats.messageCount}
                  </p>
                  <p className="text-xs font-medium text-muted-foreground">
                    Message{stats.messageCount === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="rounded-2xl border border-border/80 bg-muted/40 p-3.5">
                  <Download
                    className="mx-auto mb-1.5 h-5 w-5 text-primary"
                    aria-hidden="true"
                  />
                  <p className="font-mono text-2xl font-bold tabular-nums">
                    {stats.fileCount}
                  </p>
                  <p className="text-xs font-medium text-muted-foreground">
                    File{stats.fileCount === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm leading-relaxed text-foreground">
              <strong className="font-semibold">Note:</strong> Expired rooms are
              cleaned up on a schedule. If you still need a copy of this
              conversation, export it now.
            </div>

            {validCode && (
              <div className="space-y-2">
                <p className="text-center text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Export chat
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleExport("json")}
                    disabled={exporting !== null}
                    className="h-11 w-full"
                  >
                    {exporting === "json" ? (
                      <Loader2
                        className="mr-2 h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <FileJson className="mr-2 h-4 w-4 text-primary" aria-hidden="true" />
                    )}
                    JSON
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleExport("txt")}
                    disabled={exporting !== null}
                    className="h-11 w-full"
                  >
                    {exporting === "txt" ? (
                      <Loader2
                        className="mr-2 h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <FileText className="mr-2 h-4 w-4 text-primary" aria-hidden="true" />
                    )}
                    Text
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <Button
                asChild
                className="primary-gradient h-12 w-full border-0 text-base text-white shadow-glow hover:opacity-95"
              >
                <Link href="/create">
                  <Home className="mr-2 h-4 w-4" aria-hidden="true" />
                  Start New Chat
                </Link>
              </Button>
              <Button asChild variant="ghost" className="h-11 w-full">
                <Link href="/">Back to Home</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default function EndedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-background">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      }
    >
      <EndedContent />
    </Suspense>
  );
}
