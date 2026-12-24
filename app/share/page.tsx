"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
} from "react";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  Check,
  Clipboard,
  Clock,
  Download,
  File as FileIcon,
  FileArchive,
  FileCode,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  MessageCircle,
  Music,
  Plus,
  QrCode,
  RotateCcw,
  Send,
  Share2,
  Trash2,
  Upload,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import { FilePreview } from "@/components/file-preview";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import { ApiClientError, apiFetch, jsonBody } from "@/lib/client/api";
import {
  putFileWithProgress,
  UploadError,
  type UploadHandle,
} from "@/lib/client/upload";
import { MAX_FILE_SIZE, SHARE_EXPIRY_DAYS } from "@/lib/constants";
import {
  classifyMime,
  getExtension,
  isInlineSafeMime,
} from "@/lib/files/classify";
import { cn, formatBytes } from "@/lib/utils";

const QRCodeSVG = dynamic(
  () => import("qrcode.react").then((mod) => mod.QRCodeSVG),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-[200px] w-[200px] animate-pulse rounded-lg bg-muted"
        aria-hidden="true"
      />
    ),
  }
);

interface PresignResponse {
  id: string;
  uploadUrl: string;
  headers: Record<string, string>;
  expiresAt: string;
}

interface ShareReadyFile {
  id: string;
  name: string;
  size: number;
  mime: string;
  kind: string;
  downloadUrl: string;
  previewUrl: string;
  expiresAt: string;
}

type UploadStatus = "idle" | "uploading" | "finalizing" | "success" | "error";

const FILE_TYPE_CHIPS = [
  { label: "Images", icon: ImageIcon },
  { label: "Video", icon: Video },
  { label: "Audio", icon: Music },
  { label: "Docs", icon: FileText },
  { label: "Code", icon: FileCode },
  { label: "Archives", icon: FileArchive },
];

function formatExpiry(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "in 7 days";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function uploadErrorMessage(error: unknown): string {
  if (error instanceof UploadError) {
    if (error.status === undefined || error.status === 0) {
      return "Network error during upload. Check your connection and storage CORS, then retry.";
    }
    return error.message;
  }
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Upload failed. Please try again.";
}

function fileVisual(name: string, mime: string) {
  const kind = classifyMime(mime, name);
  if (kind === "image") {
    return {
      icon: <ImageIcon className="h-7 w-7" aria-hidden="true" />,
      tint: "bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300",
    };
  }
  if (kind === "video") {
    return {
      icon: <Video className="h-7 w-7" aria-hidden="true" />,
      tint: "bg-violet-500/10 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300",
    };
  }
  if (kind === "audio") {
    return {
      icon: <Music className="h-7 w-7" aria-hidden="true" />,
      tint: "bg-pink-500/10 text-pink-600 dark:bg-pink-400/15 dark:text-pink-300",
    };
  }
  const ext = getExtension(name);
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) {
    return {
      icon: <FileArchive className="h-7 w-7" aria-hidden="true" />,
      tint: "bg-amber-500/10 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300",
    };
  }
  if (ext === "pdf") {
    return {
      icon: <FileText className="h-7 w-7" aria-hidden="true" />,
      tint: "bg-rose-500/10 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300",
    };
  }
  if (["txt", "md", "doc", "docx"].includes(ext)) {
    return {
      icon: <FileText className="h-7 w-7" aria-hidden="true" />,
      tint: "bg-blue-500/10 text-blue-600 dark:bg-blue-400/15 dark:text-blue-300",
    };
  }
  if (
    ["js", "ts", "tsx", "jsx", "py", "go", "rs", "html", "css", "json", "sh"].includes(
      ext
    )
  ) {
    return {
      icon: <FileCode className="h-7 w-7" aria-hidden="true" />,
      tint: "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300",
    };
  }
  return {
    icon: <FileIcon className="h-7 w-7" aria-hidden="true" />,
    tint: "bg-primary/10 text-primary",
  };
}

export default function SharePage() {
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ShareReadyFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [origin, setOrigin] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<UploadHandle | null>(null);
  const tokenRef = useRef(0);
  const lastFileRef = useRef<File | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    setCanNativeShare(typeof navigator.share === "function");
    return () => {
      tokenRef.current += 1;
      uploadRef.current?.abort();
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const startUpload = useCallback(async (file: File) => {
    const token = tokenRef.current + 1;
    tokenRef.current = token;
    lastFileRef.current = file;
    setPreviewOpen(false);
    setQrOpen(false);
    setCopied(false);
    setResult(null);
    setError(null);

    if (file.size <= 0) {
      setStatus("error");
      setError("This file is empty. Choose a file with content.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setStatus("error");
      setError(
        `File too large. Maximum size is ${formatBytes(MAX_FILE_SIZE)}.`
      );
      return;
    }

    setStatus("uploading");
    setProgress(0);

    try {
      const presign = await apiFetch<PresignResponse>("/api/share/files", {
        method: "POST",
        ...jsonBody({
          name: file.name,
          mime: file.type || "application/octet-stream",
          size: file.size,
        }),
      });
      if (tokenRef.current !== token) return;

      const handle = putFileWithProgress({
        file,
        uploadUrl: presign.uploadUrl,
        headers: presign.headers,
        onProgress: (percent) => {
          if (tokenRef.current === token) setProgress(percent);
        },
      });
      uploadRef.current = handle;
      await handle.promise;
      uploadRef.current = null;
      if (tokenRef.current !== token) return;

      setStatus("finalizing");
      setProgress(100);
      const completed = await apiFetch<ShareReadyFile>(
        `/api/share/files/${presign.id}/complete`,
        { method: "POST" }
      );
      if (tokenRef.current !== token) return;
      setResult(completed);
      setStatus("success");
    } catch (err) {
      uploadRef.current = null;
      if (tokenRef.current !== token) return;
      setError(uploadErrorMessage(err));
      setStatus("error");
    }
  }, []);

  const cancelUpload = () => {
    tokenRef.current += 1;
    uploadRef.current?.abort();
    uploadRef.current = null;
    setStatus("idle");
    setProgress(0);
    setError(null);
  };

  const resetUpload = () => {
    tokenRef.current += 1;
    uploadRef.current?.abort();
    uploadRef.current = null;
    lastFileRef.current = null;
    setStatus("idle");
    setProgress(0);
    setResult(null);
    setError(null);
    setPreviewOpen(false);
    setQrOpen(false);
    setCopied(false);
    setRemoving(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeUploadedFile = async () => {
    if (!result || removing) return;
    setRemoving(true);
    try {
      const response = await fetch(
        `/api/share/files/${encodeURIComponent(result.id)}`,
        { method: "DELETE" }
      );
      if (!response.ok && response.status !== 404) {
        throw new Error("Could not remove file");
      }
      resetUpload();
      toast({ title: "File removed", variant: "success" });
    } catch {
      toast({
        title: "Failed to remove file",
        description: "Please try again.",
        variant: "destructive",
      });
      setRemoving(false);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (selected) void startUpload(selected);
  };

  const handleRetry = () => {
    if (lastFileRef.current) void startUpload(lastFileRef.current);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (status === "uploading" || status === "finalizing") return;
    if (!Array.from(event.dataTransfer.types ?? []).includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (status === "uploading" || status === "finalizing") return;
    event.preventDefault();
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (status === "uploading" || status === "finalizing") return;
    event.preventDefault();
    setIsDragging(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) void startUpload(dropped);
  };

  const shareUrl = result ? `${origin}/s/${result.id}` : "";
  const previewPath = result ? result.previewUrl : "";
  const canPreview = Boolean(result && isInlineSafeMime(result.mime));
  const isImage =
    Boolean(result) &&
    isInlineSafeMime(result?.mime ?? "") &&
    (result?.mime ?? "").toLowerCase().startsWith("image/");
  const visual = result ? fileVisual(result.name, result.mime) : null;

  const copyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({ title: "Share link copied", variant: "success" });
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copiedTimerRef.current = null;
      }, 2000);
    } catch {
      toast({
        title: "Clipboard unavailable",
        description: shareUrl,
        variant: "destructive",
      });
    }
  };

  const nativeShare = async () => {
    if (!result || !shareUrl) return;
    if (typeof navigator.share !== "function") {
      await copyLink();
      return;
    }
    try {
      await navigator.share({
        title: result.name,
        text: `Download ${result.name} from TempShare`,
        url: shareUrl,
      });
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        toast({
          title: "Could not open share sheet",
          description: "Copy the link instead.",
          variant: "destructive",
        });
      }
    }
  };

  const shareOnWhatsApp = () => {
    if (!result || !shareUrl) return;
    const text = encodeURIComponent(`${result.name}\n${shareUrl}`);
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
  };

  const shareOnTelegram = () => {
    if (!result || !shareUrl) return;
    const text = encodeURIComponent(result.name);
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${text}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="relative min-h-dvh bg-background text-foreground">
      <div
        className="bg-hero-glow pointer-events-none fixed inset-0 opacity-85"
        aria-hidden="true"
      />
      <div
        className="bg-dot-pattern pointer-events-none fixed inset-0 opacity-50 [mask-image:radial-gradient(ellipse_75%_55%_at_50%_15%,#000_25%,transparent_100%)]"
        aria-hidden="true"
      />

      <SiteHeader variant="share" />

      <main
        className="relative z-10 mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-10"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="mb-6 text-center sm:mb-7">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-card/80 px-3 py-1 text-xs font-semibold text-primary shadow-sm backdrop-blur">
            <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
            Private Temporary Links
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Share files{" "}
            <span className="text-gradient">without an account</span>
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
            Any file type up to {formatBytes(MAX_FILE_SIZE)}. Links expire
            automatically after {SHARE_EXPIRY_DAYS} days.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              Private R2 storage
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              {SHARE_EXPIRY_DAYS}-day auto-expiry
            </span>
            <span className="inline-flex items-center gap-1.5">
              <QrCode className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Instant QR code
            </span>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileSelect}
          tabIndex={-1}
        />

        {(status === "idle" || status === "error") && (
          <div
            onClick={() => fileInputRef.current?.click()}
            role="presentation"
            className={cn(
              "group relative cursor-pointer overflow-hidden rounded-3xl border-2 border-dashed border-border/90 bg-card/90 p-7 text-center shadow-elevated backdrop-blur transition-all duration-200 hover:border-primary/50 hover:bg-card sm:p-12",
              isDragging &&
                "scale-[1.01] border-primary bg-primary/5 ring-4 ring-primary/15"
            )}
          >
            <div
              className={cn(
                "primary-gradient mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-glow transition-transform duration-200 group-hover:scale-105",
                isDragging && "scale-110"
              )}
            >
              <Upload className="h-8 w-8" aria-hidden="true" />
            </div>
            <p className="text-lg font-bold tracking-tight sm:text-xl">
              {isDragging ? "Drop your file to upload" : "Choose a file to share"}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Click anywhere here or drag and drop a file to get a private link
            </p>
            <Button
              type="button"
              size="lg"
              className="primary-gradient mt-6 h-12 w-full border-0 text-base text-white shadow-glow hover:opacity-95 sm:w-auto sm:px-8"
              onClick={(event) => {
                event.stopPropagation();
                fileInputRef.current?.click();
              }}
            >
              <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
              Select file
            </Button>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-1.5">
              {FILE_TYPE_CHIPS.map(({ label, icon: Icon }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
                >
                  <Icon className="h-3 w-3" aria-hidden="true" />
                  {label}
                </span>
              ))}
            </div>
          </div>
        )}

        {(status === "uploading" || status === "finalizing") && (
          <div className="overflow-hidden rounded-3xl border border-border/80 bg-card/95 p-6 shadow-elevated backdrop-blur sm:p-7">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-foreground sm:text-base">
                  {lastFileRef.current?.name ?? "Uploading file"}
                </p>
                <p className="text-xs text-muted-foreground" aria-live="polite">
                  {status === "finalizing"
                    ? "Finalizing secure share link…"
                    : `Uploading directly to private storage…`}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-primary">
                {progress}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label="Upload progress"
              className="relative mt-5 h-3 w-full overflow-hidden rounded-full bg-muted"
            >
              <div
                className="primary-gradient relative h-full overflow-hidden rounded-full transition-[width] duration-200"
                style={{ width: `${progress}%` }}
              >
                <div className="motion-safe:animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {lastFileRef.current
                  ? formatBytes(lastFileRef.current.size)
                  : ""}
              </span>
              <Button
                type="button"
                variant="outline"
                className="h-10"
                onClick={cancelUpload}
              >
                <X className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Cancel
              </Button>
            </div>
          </div>
        )}

        {status === "error" && error && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold text-destructive">
                  {error}
                </p>
                {lastFileRef.current && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 bg-card"
                      onClick={handleRetry}
                    >
                      <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      Try again
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-10"
                      onClick={resetUpload}
                    >
                      Choose another file
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {status === "success" && result && (
          <div className="overflow-hidden rounded-3xl border border-border/80 bg-card/95 p-5 shadow-elevated backdrop-blur sm:p-7">
            <div className="flex items-start gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300">
                <Check className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold tracking-tight">
                  Ready to share
                </h2>
                <p className="text-xs text-muted-foreground">
                  Link expires {formatExpiry(result.expiresAt)}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-10 w-10 shrink-0 rounded-full"
                onClick={resetUpload}
                aria-label="Upload another file"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>

            {isImage && (
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="group relative mt-5 block w-full overflow-hidden rounded-2xl border border-border/70 bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Preview ${result.name}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewPath}
                  alt={result.name}
                  className="mx-auto max-h-64 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                />
              </button>
            )}

            {!isImage && visual && (
              <div className="mt-5 flex flex-wrap items-center gap-3.5 rounded-2xl border border-border/80 bg-muted/40 p-3.5">
                <span
                  className={cn(
                    "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl",
                    visual.tint
                  )}
                >
                  {visual.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-sm font-bold text-foreground"
                    title={result.name}
                  >
                    {result.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatBytes(result.size)}
                    {result.mime ? ` · ${result.mime}` : ""}
                  </p>
                </div>
                {canPreview && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 shrink-0 bg-card"
                    onClick={() => setPreviewOpen(true)}
                  >
                    Preview
                  </Button>
                )}
              </div>
            )}

            {isImage && canPreview && (
              <Button
                type="button"
                variant="outline"
                className="mt-3 h-10 w-full"
                onClick={() => setPreviewOpen(true)}
              >
                Open full preview
              </Button>
            )}

            <div className="mt-5">
              <label
                htmlFor="share-link-display"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                Private share link
              </label>
              <div className="flex items-center gap-2 rounded-2xl border border-border bg-muted/45 p-1.5 pl-3.5">
                <span
                  id="share-link-display"
                  className="min-w-0 flex-1 select-all truncate font-mono text-xs text-foreground sm:text-[13px]"
                >
                  {shareUrl}
                </span>
                <Button
                  type="button"
                  size="sm"
                  className="primary-gradient h-9 shrink-0 rounded-xl border-0 px-3.5 text-white shadow-sm hover:opacity-95"
                  onClick={() => void copyLink()}
                >
                  {copied ? (
                    <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Clipboard className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copied ? "Copied" : "Copy link"}
                </Button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Button asChild variant="outline" className="h-11">
                <a href={`/s/${result.id}`}>
                  <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Download
                </a>
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => setQrOpen(true)}
              >
                <QrCode className="mr-1.5 h-4 w-4" aria-hidden="true" />
                QR code
              </Button>
              <Button
                type="button"
                variant="outline"
                className="col-span-2 h-11 sm:col-span-1"
                onClick={() => void nativeShare()}
              >
                <Share2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {canNativeShare ? "Share" : "Copy again"}
              </Button>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={shareOnWhatsApp}
              >
                <MessageCircle className="mr-1.5 h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                WhatsApp
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={shareOnTelegram}
              >
                <Send className="mr-1.5 h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Telegram
              </Button>
            </div>

            <div className="mt-5 border-t border-border/70 pt-4">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={removing}
                >
                  <Plus className="mr-1.5 h-4 w-4 text-primary" aria-hidden="true" />
                  Add file
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => void removeUploadedFile()}
                  disabled={removing}
                >
                  {removing ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  )}
                  {removing ? "Removing…" : "Remove file"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-10 text-sm font-medium text-muted-foreground hover:text-foreground"
                  onClick={resetUpload}
                  disabled={removing}
                >
                  <Upload className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Share another file
                </Button>
              </div>

              {shareUrl && (
                <div className="mt-5 flex flex-col items-center gap-2.5 rounded-2xl border border-border/80 bg-muted/35 p-5">
                  <div className="rounded-2xl border border-border/80 bg-white p-3 shadow-sm">
                    <QRCodeSVG
                      value={shareUrl}
                      size={180}
                      level="M"
                      includeMargin
                      bgColor="#ffffff"
                      fgColor="#0f172a"
                    />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-semibold text-foreground">
                      Scan to download
                    </p>
                    <p className="mt-0.5 max-w-xs truncate text-[11px] text-muted-foreground">
                      {result.name}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <p className="mt-7 text-center text-xs text-muted-foreground">
          Files are stored privately, never indexed, and deleted automatically
          after {SHARE_EXPIRY_DAYS} days.
        </p>
      </main>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-y-auto rounded-2xl p-4 sm:p-5">
          <DialogHeader className="pr-9">
            <DialogTitle className="truncate text-base">
              {result?.name}
            </DialogTitle>
            <DialogDescription className="sr-only">
              File preview
            </DialogDescription>
          </DialogHeader>
          {result && (
            <FilePreview
              url={result.previewUrl}
              name={result.name}
              type={result.mime}
              size={result.size}
              onClose={() => setPreviewOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-xs rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-center">Scan to download</DialogTitle>
            <DialogDescription className="truncate text-center">
              {result?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-center py-2">
            <div className="rounded-2xl border border-border bg-white p-3.5 shadow-sm">
              {shareUrl && (
                <QRCodeSVG
                  value={shareUrl}
                  size={200}
                  level="M"
                  includeMargin
                  bgColor="#ffffff"
                  fgColor="#0f172a"
                />
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
