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
      <DialogContent className="w-[calc(100vw-2rem)] max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Export chat</DialogTitle>
          <DialogDescription>
            Download your chat history before the room expires.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="text-sm text-muted-foreground">
            {messageCount} message{messageCount !== 1 ? "s" : ""} to export
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              aria-pressed={format === "json"}
              onClick={() => setFormat("json")}
              className={cn(
                "min-h-24 rounded-xl border-2 p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                format === "json"
                  ? "border-primary bg-primary/10"
                  : "border-border bg-background hover:bg-accent"
              )}
            >
              <FileJson className="mb-2 h-6 w-6 text-primary" aria-hidden="true" />
              <div className="font-medium">JSON</div>
              <div className="text-xs text-muted-foreground">Machine readable</div>
            </button>

            <button
              type="button"
              aria-pressed={format === "txt"}
              onClick={() => setFormat("txt")}
              className={cn(
                "min-h-24 rounded-xl border-2 p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                format === "txt"
                  ? "border-primary bg-primary/10"
                  : "border-border bg-background hover:bg-accent"
              )}
            >
              <FileText className="mb-2 h-6 w-6 text-primary" aria-hidden="true" />
              <div className="font-medium">Text</div>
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
          <Button type="button" className="h-11" onClick={handleExport} disabled={loading}>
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
