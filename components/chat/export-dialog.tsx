"use client";

import { useCallback, useState } from "react";
import { Check, Download, FileJson, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";

export interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roomCode: string;
  messageCount: number;
}

type ExportFormat = "json" | "txt";

export function ExportDialog({
  open,
  onOpenChange,
  roomCode,
  messageCount,
}: ExportDialogProps) {
  const [format, setFormat] = useState<ExportFormat>("json");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleExport = useCallback(async () => {
    setLoading(true);
    setSuccess(false);

    try {
      const response = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format }),
      });

      if (!response.ok) {
        throw new Error("Export failed");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `tempchat-${roomCode}.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(anchor);

      setSuccess(true);
      toast({ title: "Chat exported", variant: "success" });
      window.setTimeout(() => {
        onOpenChange(false);
        setSuccess(false);
      }, 900);
    } catch {
      toast({
        title: "Export failed",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [format, onOpenChange, roomCode]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle>Export chat</DialogTitle>
          <DialogDescription>
            Download your chat history before the room expires.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="inline-flex rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
            {messageCount} message{messageCount !== 1 ? "s" : ""} ready to export
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              aria-pressed={format === "json"}
              onClick={() => setFormat("json")}
              className={cn(
                "min-h-24 rounded-2xl border p-4 text-left transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                format === "json"
                  ? "border-primary bg-primary/10 ring-1 ring-primary/20"
                  : "border-border/80 bg-background/70 hover:bg-accent"
              )}
            >
              <span className="mb-2.5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300">
                <FileJson className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="font-bold text-foreground">JSON</div>
              <div className="text-xs text-muted-foreground">Machine readable</div>
            </button>

            <button
              type="button"
              aria-pressed={format === "txt"}
              onClick={() => setFormat("txt")}
              className={cn(
                "min-h-24 rounded-2xl border p-4 text-left transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                format === "txt"
                  ? "border-primary bg-primary/10 ring-1 ring-primary/20"
                  : "border-border/80 bg-background/70 hover:bg-accent"
              )}
            >
              <span className="mb-2.5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="font-bold text-foreground">Text</div>
              <div className="text-xs text-muted-foreground">Human readable</div>
            </button>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="primary-gradient h-11 border-0 text-white shadow-glow hover:opacity-95"
            onClick={handleExport}
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                Exporting…
              </>
            ) : success ? (
              <>
                <Check className="mr-2 h-4 w-4" aria-hidden="true" />
                Done!
              </>
            ) : (
              <>
                <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                Download
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
