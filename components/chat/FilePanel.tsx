"use client";

import { useMemo, useState } from "react";
import {
  Download,
  File as FileIcon,
  FileArchive,
  FileCode,
  FileSpreadsheet,
  FileText,
  Music,
  Video,
} from "lucide-react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  attachmentDownloadUrl,
  attachmentInlineUrl,
} from "@/components/chat/attachments/AttachmentView";
import type { AnyAttachment } from "@/components/chat/attachments/AttachmentView";
import { getExtension } from "@/lib/files/classify";
import { cn, formatBytes } from "@/lib/utils";
import type { MessageDTO } from "@/types/message";

type FileTab = "all" | "images" | "audio" | "files";

interface FileEntry {
  message: MessageDTO;
  attachment: AnyAttachment;
}

export interface FilePanelProps {
  open: boolean;
  onClose: () => void;
  messages: MessageDTO[];
  onJumpToMessage: (id: string) => void;
}

const TABS: { value: FileTab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "images", label: "Images" },
  { value: "audio", label: "Audio" },
  { value: "files", label: "Files" },
];

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  } catch {
    return "";
  }
}

function matchesTab(entry: FileEntry, tab: FileTab): boolean {
  if (tab === "all") return true;
  const kind = entry.attachment.kind;
  if (tab === "images") return kind === "image";
  if (tab === "audio") return kind === "audio";
  return kind === "file" || kind === "video";
}

function fileBadgeMeta(entry: FileEntry): { node: React.ReactNode; tint: string } {
  const { attachment } = entry;
  if (attachment.kind === "image") {
    return {
      tint: "bg-muted",
      node: (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={attachmentInlineUrl(attachment)}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ),
    };
  }
  if (attachment.kind === "video") {
    return {
      tint: "bg-violet-500/10 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300",
      node: <Video className="h-5 w-5" aria-hidden="true" />,
    };
  }
  if (attachment.kind === "audio") {
    return {
      tint: "bg-pink-500/10 text-pink-600 dark:bg-pink-400/15 dark:text-pink-300",
      node: <Music className="h-5 w-5" aria-hidden="true" />,
    };
  }
  const ext = getExtension(attachment.name);
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) {
    return {
      tint: "bg-amber-500/10 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300",
      node: <FileArchive className="h-5 w-5" aria-hidden="true" />,
    };
  }
  if (
    ["js", "ts", "tsx", "jsx", "py", "go", "rs", "java", "c", "cpp", "cs", "html", "css", "json", "xml", "sh"].includes(
      ext
    )
  ) {
    return {
      tint: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300",
      node: <FileCode className="h-5 w-5" aria-hidden="true" />,
    };
  }
  if (["xls", "xlsx", "csv", "ods"].includes(ext)) {
    return {
      tint: "bg-teal-500/10 text-teal-600 dark:bg-teal-400/15 dark:text-teal-300",
      node: <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />,
    };
  }
  if (ext === "pdf") {
    return {
      tint: "bg-rose-500/10 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300",
      node: <FileText className="h-5 w-5" aria-hidden="true" />,
    };
  }
  if (["txt", "md", "doc", "docx", "rtf", "odt"].includes(ext)) {
    return {
      tint: "bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300",
      node: <FileText className="h-5 w-5" aria-hidden="true" />,
    };
  }
  return {
    tint: "bg-primary/10 text-primary",
    node: <FileIcon className="h-5 w-5" aria-hidden="true" />,
  };
}

export function FilePanel({ open, onClose, messages, onJumpToMessage }: FilePanelProps) {
  const [tab, setTab] = useState<FileTab>("all");

  const entries = useMemo<FileEntry[]>(() => {
    const list: FileEntry[] = [];
    for (const message of messages) {
      if (message.attachment) list.push({ message, attachment: message.attachment });
    }
    return list.sort((a, b) => {
      const diff = Date.parse(b.message.createdAt) - Date.parse(a.message.createdAt);
      if (diff !== 0) return diff;
      return b.message.id.localeCompare(a.message.id);
    });
  }, [messages]);

  const visible = useMemo(
    () => entries.filter((entry) => matchesTab(entry, tab)),
    [entries, tab]
  );

  return (
    <Sheet open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <SheetContent side="auto">
        <SheetHeader>
          <SheetTitle>Shared files</SheetTitle>
          <SheetDescription>
            {entries.length === 0
              ? "Files shared in this room will appear here."
              : `${entries.length} file${entries.length === 1 ? "" : "s"} shared in this room.`}
          </SheetDescription>
        </SheetHeader>

        <div className="shrink-0 border-b border-border/70 px-4 py-2.5">
          <div
            role="tablist"
            aria-label="Filter shared files"
            className="grid grid-cols-4 gap-1 rounded-xl bg-muted/60 p-1"
          >
            {TABS.map((item) => {
              const selected = tab === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setTab(item.value)}
                  className={cn(
                    "min-h-9 rounded-lg px-2 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <SheetBody className="space-y-2 p-4">
          {visible.length === 0 ? (
            <div className="flex h-full min-h-44 flex-col items-center justify-center gap-2.5 text-center text-sm text-muted-foreground">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                <FileIcon className="h-6 w-6 opacity-60" aria-hidden="true" />
              </span>
              <p className="font-medium">
                {entries.length === 0 ? "No files shared yet" : "No files match this filter"}
              </p>
            </div>
          ) : (
            visible.map((entry) => {
              const { message, attachment } = entry;
              const badge = fileBadgeMeta(entry);
              return (
                <div
                  key={`${message.id}-${attachment.name}`}
                  className="flex min-w-0 items-center gap-2.5 rounded-2xl border border-border/80 bg-background/70 p-2.5 transition-colors hover:border-primary/30 hover:bg-card"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToMessage(message.id);
                    }}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`Show ${attachment.name} in chat`}
                  >
                    <span
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl",
                        badge.tint
                      )}
                    >
                      {badge.node}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className="block truncate text-sm font-semibold text-foreground"
                        title={attachment.name}
                      >
                        {attachment.name}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                        {formatBytes(attachment.size)} · {message.senderName} ·{" "}
                        {formatTime(message.createdAt)}
                      </span>
                    </span>
                  </button>
                  <a
                    href={attachmentDownloadUrl(attachment)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Download ${attachment.name}`}
                    title={`Download ${attachment.name}`}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              );
            })
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
