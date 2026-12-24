"use client";

import { useState } from "react";
import {
  Download,
  File as FileIcon,
  FileArchive,
  FileCode,
  FileSpreadsheet,
  FileText,
  Music,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { getExtension } from "@/lib/files/classify";
import { formatBytes } from "@/lib/utils";
import type { Attachment, AttachmentKind, LegacyAttachment } from "@/types/message";

export type AnyAttachment = Attachment | LegacyAttachment;

export function isCanonicalAttachment(
  attachment: AnyAttachment
): attachment is Attachment {
  return typeof (attachment as Attachment).fileId === "string";
}

export function attachmentInlineUrl(attachment: AnyAttachment): string {
  if (isCanonicalAttachment(attachment)) {
    return `/api/files/${encodeURIComponent(attachment.fileId)}?disposition=inline`;
  }
  return attachment.url;
}

export function attachmentDownloadUrl(attachment: AnyAttachment): string {
  if (isCanonicalAttachment(attachment)) {
    return `/api/files/${encodeURIComponent(attachment.fileId)}?disposition=attachment`;
  }
  return `/api/download?url=${encodeURIComponent(attachment.url)}&name=${encodeURIComponent(
    attachment.name
  )}`;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function DownloadLink({
  attachment,
  label = "Download",
  className,
}: {
  attachment: AnyAttachment;
  label?: string;
  className?: string;
}) {
  return (
    <a
      href={attachmentDownloadUrl(attachment)}
      target="_blank"
      rel="noopener noreferrer"
      className={
        className ??
        "inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      }
    >
      <Download className="h-4 w-4" aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}

function ImageAttachment({ attachment }: { attachment: AnyAttachment }) {
  const [open, setOpen] = useState(false);
  const src = attachmentInlineUrl(attachment);
  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block max-w-full overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`View image ${attachment.name}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={attachment.name}
          loading="lazy"
          className="max-h-72 max-w-full rounded-xl object-cover"
        />
      </button>
      <div className="flex min-w-0 items-center gap-2 text-xs opacity-80">
        <span className="truncate" title={attachment.name}>
          {attachment.name}
        </span>
        <span className="shrink-0">· {formatBytes(attachment.size)}</span>
        <DownloadLink attachment={attachment} className="ml-auto inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[96vw] border-border bg-black/95 p-2 text-white sm:max-w-4xl">
          <DialogTitle className="sr-only">{attachment.name}</DialogTitle>
          <div className="flex items-center justify-center pt-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={attachment.name}
              className="max-h-[78dvh] w-auto max-w-full rounded-lg object-contain"
            />
          </div>
          <div className="flex justify-center pb-1">
            <DownloadLink
              attachment={attachment}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function VideoAttachment({ attachment }: { attachment: AnyAttachment }) {
  const src = attachmentInlineUrl(attachment);
  return (
    <div className="w-full min-w-0 space-y-1">
      <video
        controls
        playsInline
        preload="metadata"
        className="max-h-80 w-full rounded-xl bg-black"
        src={src}
      >
        Your browser does not support video playback.
      </video>
      <div className="flex min-w-0 items-center gap-2 text-xs opacity-80">
        <span className="truncate" title={attachment.name}>
          {attachment.name}
        </span>
        <span className="shrink-0">· {formatBytes(attachment.size)}</span>
        <DownloadLink attachment={attachment} className="ml-auto inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      </div>
    </div>
  );
}

function AudioAttachment({
  attachment,
  isVoice,
}: {
  attachment: AnyAttachment;
  isVoice?: boolean;
}) {
  const src = attachmentInlineUrl(attachment);
  const duration =
    isCanonicalAttachment(attachment) && attachment.durationMs
      ? ` · ${formatDuration(attachment.durationMs)}`
      : "";
  return (
    <div className="w-full min-w-0 space-y-2">
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background/20">
          <Music className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-medium" title={attachment.name}>
            {isVoice ? "Voice message" : attachment.name}
          </div>
          <div className="text-[11px] opacity-80">
            {isVoice ? `${formatDuration(
              isCanonicalAttachment(attachment) && attachment.durationMs
                ? attachment.durationMs
                : 0
            )}${duration ? "" : ""}` : formatBytes(attachment.size)}
          </div>
        </div>
        <DownloadLink
          attachment={attachment}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg opacity-80 hover:bg-background/20 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          label=""
        />
      </div>
      <audio controls preload="metadata" className="h-10 w-full min-w-0 max-w-[320px]" src={src}>
        Your browser does not support audio playback.
      </audio>
      {isVoice && attachment.name ? (
        <span className="sr-only">{attachment.name}</span>
      ) : null}
    </div>
  );
}

function iconForFile(attachment: AnyAttachment): React.ReactNode {
  const ext = getExtension(attachment.name);
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) {
    return <FileArchive className="h-5 w-5" aria-hidden="true" />;
  }
  if (["js", "ts", "tsx", "jsx", "py", "go", "rs", "java", "c", "cpp", "cs", "html", "css", "json", "xml", "sh"].includes(ext)) {
    return <FileCode className="h-5 w-5" aria-hidden="true" />;
  }
  if (["xls", "xlsx", "csv", "ods"].includes(ext)) {
    return <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />;
  }
  if (attachment.kind === "audio") return <Music className="h-5 w-5" aria-hidden="true" />;
  if (["txt", "md", "pdf", "doc", "docx", "rtf", "odt"].includes(ext)) {
    return <FileText className="h-5 w-5" aria-hidden="true" />;
  }
  return <FileIcon className="h-5 w-5" aria-hidden="true" />;
}

function FileCard({ attachment }: { attachment: AnyAttachment }) {
  const ext = getExtension(attachment.name);
  const badge = (ext || attachment.kind).toUpperCase().slice(0, 5);
  return (
    <div className="flex w-full min-w-0 max-w-sm items-center gap-3 rounded-xl border border-border bg-background/60 p-2.5 text-foreground">
      <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-primary/10 text-primary">
        {iconForFile(attachment)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium" title={attachment.name}>
          {attachment.name}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold">
            {badge}
          </span>
          <span>{formatBytes(attachment.size)}</span>
        </div>
      </div>
      <a
        href={attachmentDownloadUrl(attachment)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Download ${attachment.name}`}
        title={`Download ${attachment.name}`}
      >
        <Download className="h-5 w-5" aria-hidden="true" />
      </a>
    </div>
  );
}

export interface AttachmentViewProps {
  attachment: AnyAttachment;
  isVoice?: boolean;
}

export function AttachmentView({ attachment, isVoice }: AttachmentViewProps) {
  const kind: AttachmentKind = attachment.kind;
  if (kind === "image") return <ImageAttachment attachment={attachment} />;
  if (kind === "video") return <VideoAttachment attachment={attachment} />;
  if (kind === "audio") return <AudioAttachment attachment={attachment} isVoice={isVoice} />;
  return <FileCard attachment={attachment} />;
}
