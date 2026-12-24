import type { AttachmentKind } from "@/types/message";

const AUDIO_EXTENSIONS = new Set([
  "mp3", "wav", "ogg", "oga", "opus", "m4a", "aac", "flac", "amr", "weba",
]);
const VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov", "m4v", "ogv", "mkv", "avi"]);
const IMAGE_EXTENSIONS = new Set([
  "jpg", "jpeg", "png", "gif", "webp", "avif", "bmp", "heic", "heif", "svg",
]);

export function getExtension(fileName: string): string {
  const base = String(fileName ?? "").replace(/\\/g, "/").split("/").pop() || "";
  const dot = base.lastIndexOf(".");
  if (dot <= 0 || dot === base.length - 1) return "";
  const ext = base.slice(dot + 1).toLowerCase();
  if (!/^[a-z0-9]{1,12}$/.test(ext)) return "";
  return ext;
}

export function classifyMime(mime: string, fileName: string): AttachmentKind {
  const normalizedMime = String(mime ?? "").toLowerCase();
  if (normalizedMime.startsWith("image/")) return "image";
  if (normalizedMime.startsWith("video/")) return "video";
  if (normalizedMime.startsWith("audio/")) return "audio";

  const ext = getExtension(fileName);
  if (AUDIO_EXTENSIONS.has(ext)) return "audio";
  if (VIDEO_EXTENSIONS.has(ext)) return "video";
  if (IMAGE_EXTENSIONS.has(ext)) return "image";
  return "file";
}

const INLINE_SAFE_EXACT = new Set(["application/pdf", "text/plain"]);

export function isInlineSafeMime(mime: string): boolean {
  const normalized = String(mime ?? "").toLowerCase().split(";")[0].trim();
  if (normalized === "image/svg+xml") return false;
  if (normalized.startsWith("image/")) return true;
  if (normalized.startsWith("video/")) return true;
  if (normalized.startsWith("audio/")) return true;
  return INLINE_SAFE_EXACT.has(normalized);
}
