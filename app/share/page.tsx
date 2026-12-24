"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
} from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  Check,
  Clipboard,
  Download,
  File as FileIcon,
  FileCode,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  MessageCircle,
  Music,
  QrCode,
  Send,
  Share2,
  Upload,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import { FilePreview } from "@/components/file-preview";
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

function iconForFile(name: string, mime: string) {
  const kind = classifyMime(mime, name);
  if (kind === "image") return <ImageIcon className="h-8 w-8" aria-hidden="true" />;
  if (kind === "video") return <Video className="h-8 w-8" aria-hidden="true" />;
  if (kind === "audio") return <Music className="h-8 w-8" aria-hidden="true" />;
  const ext = getExtension(name);
  if (["pdf", "txt", "md", "doc", "docx"].includes(ext)) {
    return <FileText className="h-8 w-8" aria-hidden="true" />;
  }
  if (
    ["js", "ts", "tsx", "jsx", "py", "go", "rs", "html", "css", "json", "sh"].includes(
      ext
    )
  ) {
    return <FileCode className="h-8 w-8" aria-hidden="true" />;
  }
  return <FileIcon className="h-8 w-8" aria-hidden="true" />;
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
    if (fileInputRef.current) fileInputRef.current.value = "";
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
  const busy = status === "uploading" || status === "finalizing";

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
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
          >
            <UploadCloud className="h-5 w-5 text-primary" aria-hidden="true" />
            TempShare
          </Link>
          <Link
            href="/create"
            className="text-sm font-medium text-primary hover:underline"
          >
            Start a chat
          </Link>
        </div>
      </header>

      <main
        className="mx-auto w-full max-w-2xl px-4 py-6 sm:py-10"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold sm:text-3xl">
            Share files without an account
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Any file type up to {formatBytes(MAX_FILE_SIZE)}. Links expire
            automatically after {SHARE_EXPIRY_DAYS} days.
          </p>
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
            className={cn(
              "rounded-2xl border-2 border-dashed border-border bg-card p-6 text-center transition-colors sm:p-12",
              isDragging && "border-primary bg-primary/5"
            )}
          >
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Upload className="h-8 w-8" aria-hidden="true" />
            </div>
            <p className="text-lg font-semibold">
              {isDragging ? "Drop to upload" : "Choose a file to share"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tap to browse, or drag and drop a file here
            </p>
            <Button
              type="button"
              className="mt-5 h-12 w-full text-base sm:w-auto sm:px-8"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
              Select file
            </Button>
            <p className="mt-4 text-xs text-muted-foreground">
              Max {formatBytes(MAX_FILE_SIZE)} · files stay private on
              Cloudflare R2
            </p>
          </div>
        )}

        {(status === "uploading" || status === "finalizing") && (
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {lastFileRef.current?.name ?? "Uploading file"}
                </p>
                <p className="text-xs text-muted-foreground" aria-live="polite">
                  {status === "finalizing"
                    ? "Finalizing upload…"
                    : `Uploading… ${progress}%`}
                </p>
              </div>
            </div>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label="Upload progress"
              className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                type="button"
                variant="outline"
                className="h-11"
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
            className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/5 p-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium text-destructive">
                  {error}
                </p>
                {lastFileRef.current && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11"
                      onClick={handleRetry}
                    >
                      Try again
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11"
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
          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Check className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-semibold">Upload complete</h2>
                <p className="text-xs text-muted-foreground">
                  Link expires {formatExpiry(result.expiresAt)}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-11 w-11 shrink-0"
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
                className="mt-4 block w-full overflow-hidden rounded-xl bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Preview ${result.name}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewPath}
                  alt={result.name}
                  className="mx-auto max-h-64 w-auto object-contain"
                />
              </button>
            )}

            {!isImage && (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/40 p-3">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-background text-primary">
                  {iconForFile(result.name, result.mime)}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-sm font-medium"
                    title={result.name}
                  >
                    {result.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatBytes(result.size)}
                    {result.mime ? ` · ${result.mime}` : ""}
                  </p>
                </div>
                {canPreview && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 shrink-0"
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
                className="mt-4 h-11 w-full"
                onClick={() => setPreviewOpen(true)}
              >
                Open full preview
              </Button>
            )}

            <div className="mt-5">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                Share link
              </label>
              <div className="break-all rounded-xl border border-border bg-muted/50 p-3 font-mono text-xs">
                {shareUrl}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Button
                type="button"
                className="h-11"
                onClick={() => void copyLink()}
              >
                {copied ? (
                  <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
                ) : (
                  <Clipboard className="mr-1.5 h-4 w-4" aria-hidden="true" />
                )}
                {copied ? "Copied" : "Copy link"}
              </Button>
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
                className="h-11"
                onClick={() => void nativeShare()}
              >
                <Share2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {canNativeShare ? "Share" : "Copy"}
              </Button>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={shareOnWhatsApp}
              >
                <MessageCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
                WhatsApp
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={shareOnTelegram}
              >
                <Send className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Telegram
              </Button>
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Files are stored privately, never indexed, and deleted automatically
          after {SHARE_EXPIRY_DAYS} days.
        </p>
      </main>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-y-auto rounded-2xl p-3 sm:p-4">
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
        <DialogContent className="w-[calc(100vw-2rem)] max-w-xs rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-center">Scan to download</DialogTitle>
            <DialogDescription className="truncate text-center">
              {result?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-center py-2">
            <div className="rounded-2xl border border-border bg-white p-3">
              {shareUrl && (
                <QRCodeSVG
                  value={shareUrl}
                  size={200}
                  level="M"
                  includeMargin
                  bgColor="#ffffff"
                  fgColor="#111827"
                />
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
