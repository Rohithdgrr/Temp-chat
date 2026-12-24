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

function FileTypeIcon({ entry }: { entry: FileEntry }) {
  const { attachment } = entry;
  if (attachment.kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={attachmentInlineUrl(attachment)}
        alt=""
        loading="lazy"
        className="h-full w-full object-cover"
      />
    );
  }
  if (attachment.kind === "video") {
    return <Video className="h-5 w-5" aria-hidden="true" />;
  }
  if (attachment.kind === "audio") {
    return <Music className="h-5 w-5" aria-hidden="true" />;
  }
  const ext = getExtension(attachment.name);
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) {
    return <FileArchive className="h-5 w-5" aria-hidden="true" />;
  }
  if (
    ["js", "ts", "tsx", "jsx", "py", "go", "rs", "java", "c", "cpp", "cs", "html", "css", "json", "xml", "sh"].includes(
      ext
    )
  ) {
    return <FileCode className="h-5 w-5" aria-hidden="true" />;
  }
  if (["xls", "xlsx", "csv", "ods"].includes(ext)) {
    return <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />;
  }
  if (["txt", "md", "pdf", "doc", "docx", "rtf", "odt"].includes(ext)) {
    return <FileText className="h-5 w-5" aria-hidden="true" />;
  }
  return <FileIcon className="h-5 w-5" aria-hidden="true" />;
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

        <div
          role="tablist"
          aria-label="Filter shared files"
          className="flex shrink-0 gap-1 border-b border-border px-3 py-2"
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
                  "min-h-11 flex-1 rounded-lg px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <SheetBody className="space-y-2">
          {visible.length === 0 ? (
            <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
              <FileIcon className="h-8 w-8 opacity-50" aria-hidden="true" />
              <p>{entries.length === 0 ? "No files shared yet" : "No files match this filter"}</p>
            </div>
          ) : (
            visible.map((entry) => {
              const { message, attachment } = entry;
              return (
                <div
                  key={`${message.id}-${attachment.name}`}
                  className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-background p-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToMessage(message.id);
                    }}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`Show ${attachment.name} in chat`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
                      <FileTypeIcon entry={entry} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className="block truncate text-sm font-medium"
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
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
