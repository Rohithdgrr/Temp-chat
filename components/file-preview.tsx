"use client";

import { useEffect, useState } from "react";
import { File as FileIcon, FileText, Music, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { classifyMime, isInlineSafeMime } from "@/lib/files/classify";
import { cn, formatBytes } from "@/lib/utils";

interface FilePreviewProps {
  url: string;
  name: string;
  type: string;
  size: number;
  onClose?: () => void;
  className?: string;
}

type PreviewKind = "image" | "video" | "audio" | "pdf" | "text" | "other";

function detectPreviewKind(type: string, name: string): PreviewKind {
  const mime = (type || "").toLowerCase().split(";")[0].trim();
  if (isInlineSafeMime(mime)) {
    if (mime.startsWith("image/")) return "image";
    if (mime.startsWith("video/")) return "video";
    if (mime.startsWith("audio/")) return "audio";
    if (mime === "application/pdf") return "pdf";
    if (mime === "text/plain") return "text";
  }
  const kind = classifyMime(mime, name);
  if (kind === "image" && mime !== "image/svg+xml") return "image";
  if (kind === "video") return "video";
  if (kind === "audio") return "audio";
  return "other";
}

function CloseButton({ onClose }: { onClose?: () => void }) {
  if (!onClose) return null;
  return (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      className="absolute right-2.5 top-2.5 z-10 h-9 w-9 rounded-full border border-border/70 bg-card/90 shadow-soft backdrop-blur"
      onClick={onClose}
      aria-label="Close preview"
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </Button>
  );
}

function FileMeta({
  name,
  size,
}: {
  name: string;
  size: number;
}) {
  return (
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-semibold text-foreground" title={name}>
        {name}
      </p>
      <p className="font-mono text-xs text-muted-foreground">{formatBytes(size)}</p>
    </div>
  );
}

export function FilePreview({
  url,
  name,
  type,
  size,
  onClose,
  className,
}: FilePreviewProps) {
  const previewKind = detectPreviewKind(type, name);
  const cardClass = cn("relative overflow-hidden rounded-2xl border-border/80", className);

  if (previewKind === "image") {
    return (
      <div className={cn("relative flex justify-center rounded-2xl bg-muted/40 p-2", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={name}
          className="max-h-[70dvh] w-auto max-w-full rounded-xl object-contain"
        />
        <CloseButton onClose={onClose} />
      </div>
    );
  }

  if (previewKind === "video") {
    return (
      <Card className={cardClass}>
        <CloseButton onClose={onClose} />
        <video
          src={url}
          controls
          playsInline
          preload="metadata"
          className="max-h-[70dvh] w-full bg-black"
        />
        <div className="flex items-center gap-2 p-3.5">
          <FileMeta name={name} size={size} />
        </div>
      </Card>
    );
  }

  if (previewKind === "audio") {
    return (
      <Card className={cardClass}>
        <CloseButton onClose={onClose} />
        <div className="space-y-3.5 p-4 pr-14">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Music className="h-5 w-5" aria-hidden="true" />
            </span>
            <FileMeta name={name} size={size} />
          </div>
          <audio
            src={url}
            controls
            preload="metadata"
            className="w-full min-w-0"
          />
        </div>
      </Card>
    );
  }

  if (previewKind === "pdf") {
    return (
      <Card className={cardClass}>
        <CloseButton onClose={onClose} />
        <div className="flex items-center gap-2.5 border-b border-border/70 p-3 pr-14">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
          <FileMeta name={name} size={size} />
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 shrink-0 items-center rounded-lg px-2.5 text-xs font-semibold text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Open
          </a>
        </div>
        <iframe
          src={url}
          title={name}
          className="h-[60dvh] w-full bg-muted"
        />
      </Card>
    );
  }

  if (previewKind === "text") {
    return <TextPreview url={url} name={name} size={size} onClose={onClose} className={cardClass} />;
  }

  return (
    <Card className={cardClass}>
      <CloseButton onClose={onClose} />
      <div className="flex items-center gap-3 p-4 pr-14">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <FileIcon className="h-6 w-6" aria-hidden="true" />
        </span>
        <FileMeta name={name} size={size} />
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          Open
        </a>
      </div>
    </Card>
  );
}

function TextPreview({
  url,
  name,
  size,
  onClose,
  className,
}: {
  url: string;
  name: string;
  size: number;
  onClose?: () => void;
  className?: string;
}) {
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [truncated, setTruncated] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(false);
    setContent(null);
    setTruncated(false);

    (async () => {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error("Preview fetch failed");
        const text = await response.text();
        if (!active) return;
        const limit = 20_000;
        setContent(text.slice(0, limit));
        setTruncated(text.length > limit);
      } catch (err) {
        if (!active || (err as { name?: string })?.name === "AbortError") return;
        setError(true);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [url]);

  return (
    <Card className={className}>
      <CloseButton onClose={onClose} />
      <div className="flex items-center gap-2.5 border-b border-border/70 p-3 pr-14">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <FileText className="h-4 w-4" aria-hidden="true" />
        </span>
        <FileMeta name={name} size={size} />
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 shrink-0 items-center rounded-lg px-2.5 text-xs font-semibold text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Open
        </a>
      </div>
      <div className="max-h-[50dvh] overflow-auto bg-muted/40">
        {loading ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            Loading preview…
          </p>
        ) : error ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            Unable to preview this file.
          </p>
        ) : (
          <pre className="whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed text-foreground">
            {content}
          </pre>
        )}
      </div>
      {truncated && (
        <p className="border-t border-border/70 px-3 py-2 text-center text-[11px] font-medium text-muted-foreground">
          Preview limited to the first 20,000 characters
        </p>
      )}
    </Card>
  );
}
