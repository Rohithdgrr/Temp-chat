"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle,
  FileJson,
  FileText,
  Home,
  Loader2,
  MessageSquare,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCode, isValidCode, normalizeCode } from "@/lib/code-generator";
import { toast } from "@/components/ui/toaster";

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
    <div className="flex min-h-dvh items-center justify-center bg-background p-4 text-foreground">
      <Card className="w-full max-w-md rounded-2xl shadow-lg">
        <CardHeader className="space-y-2 p-5 pb-2 text-center sm:p-6 sm:pb-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CheckCircle className="h-9 w-9" aria-hidden="true" />
          </div>
          <CardTitle className="text-2xl">Session Ended</CardTitle>
          <p className="text-sm text-muted-foreground">
            This chat room is closed.
          </p>
        </CardHeader>

        <CardContent className="space-y-5 p-5 pt-4 sm:p-6 sm:pt-4">
          <div className="text-center">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Room Code
            </p>
            <Badge
              variant="outline"
              className="px-4 py-1 font-mono text-lg font-bold"
            >
              {validCode ? formatCode(code) : "------"}
            </Badge>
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
              <div className="rounded-xl border border-border bg-muted/40 p-3">
                <MessageSquare
                  className="mx-auto mb-1 h-5 w-5 text-muted-foreground"
                  aria-hidden="true"
                />
                <p className="text-xl font-bold tabular-nums">
                  {stats.messageCount}
                </p>
                <p className="text-xs text-muted-foreground">
                  Message{stats.messageCount === 1 ? "" : "s"}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 p-3">
                <Download
                  className="mx-auto mb-1 h-5 w-5 text-muted-foreground"
                  aria-hidden="true"
                />
                <p className="text-xl font-bold tabular-nums">
                  {stats.fileCount}
                </p>
                <p className="text-xs text-muted-foreground">
                  File{stats.fileCount === 1 ? "" : "s"}
                </p>
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-foreground">
            <strong>Note:</strong> Expired rooms are cleaned up on a schedule.
            If you still need a copy of this conversation, export it now.
          </div>

          {validCode && (
            <div className="space-y-2">
              <p className="text-center text-sm font-medium">Export chat</p>
              <div className="grid grid-cols-2 gap-2">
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
                    <FileJson className="mr-2 h-4 w-4" aria-hidden="true" />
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
                    <FileText className="mr-2 h-4 w-4" aria-hidden="true" />
                  )}
                  Text
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2 pt-1">
            <Button asChild className="h-12 w-full text-base">
              <Link href="/create">
                <Home className="mr-2 h-4 w-4" aria-hidden="true" />
                Start New Chat
              </Link>
            </Button>
            <Button asChild variant="ghost" className="h-11 w-full">
              <Link href="/">Back to Home</Link>
            </Button>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            Thank you for using TempChat!
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function EndedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-background">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <EndedContent />
    </Suspense>
  );
}
