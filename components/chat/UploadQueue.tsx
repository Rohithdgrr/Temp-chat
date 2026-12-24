"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Music, RotateCcw, Trash2, X } from "lucide-react";
import { cn, formatBytes } from "@/lib/utils";
import type { UploadItem } from "@/hooks/use-upload-queue";

interface UploadQueueProps {
  items: UploadItem[];
  onCancel: (clientId: string) => void;
  onRetry: (clientId: string) => void;
  onDismiss: (clientId: string) => void;
}

function statusLabel(item: UploadItem): string {
  switch (item.status) {
    case "queued":
      return "Queued…";
    case "requesting":
      return "Preparing…";
    case "uploading":
      return `Uploading ${item.progress}%`;
    case "finalizing":
      return "Finalizing…";
    case "error":
      return item.error ?? "Upload failed";
    case "canceled":
      return "Canceled";
    default:
      return "";
  }
}

function isActive(status: UploadItem["status"]): boolean {
  return status === "queued" || status === "requesting" || status === "uploading" || status === "finalizing";
}

export function UploadQueue({ items, onCancel, onRetry, onDismiss }: UploadQueueProps) {
  const [expanded, setExpanded] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  if (items.length === 0) return null;

  const visible = expanded ? items : items.slice(0, 4);
  const hiddenCount = items.length - visible.length;
  const mobileVisible = mobileExpanded ? visible : visible.slice(0, 2);
  const mobileHidden = visible.length - mobileVisible.length;

  return (
    <div className="shrink-0 px-2 pb-1 pt-2 sm:px-4">
      <div className="mx-auto max-h-[30dvh] w-full max-w-3xl space-y-1.5 overflow-y-auto">
        {visible.map((item) => {
          const showOnMobile = mobileExpanded || mobileVisible.includes(item);
          const active = isActive(item.status);
          return (
            <div
              key={item.clientId}
              className={cn(
                "min-w-0 rounded-2xl border border-border/80 bg-card/95 p-2.5 shadow-sm backdrop-blur",
                item.status === "error" && "border-destructive/35 bg-destructive/5",
                !showOnMobile && "hidden sm:block"
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted">
                  {item.previewUrl && item.kind === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.previewUrl} alt="" className="h-full w-full object-cover" />
                  ) : item.kind === "audio" || item.requestType === "voice" ? (
                    <Music className="h-5 w-5 text-primary" aria-hidden="true" />
                  ) : (
                    <span className="font-mono text-[10px] font-bold uppercase text-muted-foreground">
                      {(item.name.split(".").pop() || "file").slice(0, 4)}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    {item.status === "error" ? (
                      <AlertCircle className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                    ) : item.status === "finalizing" ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden="true" />
                    ) : null}
                    <span className="truncate text-xs font-semibold text-foreground" title={item.name}>
                      {item.name}
                    </span>
                    <span className="ml-auto shrink-0 font-mono text-[11px] text-muted-foreground">
                      {formatBytes(item.size)}
                    </span>
                  </div>
                  <div
                    className={cn(
                      "mt-1.5 flex min-w-0 items-center gap-2 text-[11px]",
                      item.status === "error" ? "font-medium text-destructive" : "text-muted-foreground"
                    )}
                  >
                    {active && item.status !== "queued" && item.status !== "requesting" ? (
                      <div
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={item.progress}
                        aria-label={`Upload progress for ${item.name}`}
                        className="relative h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-muted sm:w-36"
                      >
                        <div
                          className="primary-gradient relative h-full overflow-hidden rounded-full transition-[width]"
                          style={{ width: `${item.progress}%` }}
                        >
                          <div className="motion-safe:animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
                        </div>
                      </div>
                    ) : item.status === "finalizing" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    ) : null}
                    <span className="min-w-0 truncate" title={statusLabel(item)}>
                      {statusLabel(item)}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  {active && item.status !== "finalizing" ? (
                    <button
                      type="button"
                      onClick={() => onCancel(item.clientId)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label={`Cancel upload of ${item.name}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : null}
                  {(item.status === "error" || item.status === "canceled") && (
                    <>
                      <button
                        type="button"
                        onClick={() => onRetry(item.clientId)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`Retry upload of ${item.name}`}
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDismiss(item.clientId)}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`Dismiss ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="hidden min-h-9 w-full rounded-xl border border-border/70 bg-card/80 text-xs font-semibold text-primary hover:bg-accent sm:block"
          >
            Show {hiddenCount} more
          </button>
        )}
        {expanded && items.length > 4 && (
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="hidden min-h-9 w-full rounded-xl text-xs font-medium text-muted-foreground hover:bg-accent sm:block"
          >
            Show fewer
          </button>
        )}
        {mobileHidden > 0 && (
          <button
            type="button"
            onClick={() => setMobileExpanded(true)}
            className="min-h-9 w-full rounded-xl border border-border/70 bg-card/80 text-xs font-semibold text-primary hover:bg-accent sm:hidden"
          >
            {mobileHidden} more
          </button>
        )}
        {mobileExpanded && visible.length > 2 && (
          <button
            type="button"
            onClick={() => setMobileExpanded(false)}
            className="min-h-9 w-full rounded-xl text-xs font-medium text-muted-foreground hover:bg-accent sm:hidden"
          >
            Show fewer
          </button>
        )}
      </div>
    </div>
  );
}
