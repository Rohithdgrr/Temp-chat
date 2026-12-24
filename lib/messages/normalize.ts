import type { Attachment, AttachmentKind, LegacyAttachment } from "@/types/message";
import { classifyMime } from "@/lib/files/classify";
import { sanitizeFileName } from "@/lib/files/name";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const KINDS: AttachmentKind[] = ["image", "video", "audio", "file"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export function normalizeAttachment(
  metadata: unknown
): Attachment | LegacyAttachment | null {
  if (!isRecord(metadata)) return null;

  const canonical = metadata.attachment;
  if (isRecord(canonical)) {
    if (
      typeof canonical.fileId === "string" &&
      UUID_PATTERN.test(canonical.fileId) &&
      typeof canonical.name === "string" &&
      typeof canonical.size === "number" &&
      typeof canonical.mime === "string" &&
      typeof canonical.kind === "string" &&
      KINDS.includes(canonical.kind as AttachmentKind)
    ) {
      const attachment: Attachment = {
        fileId: canonical.fileId,
        name: canonical.name,
        size: canonical.size,
        mime: canonical.mime,
        kind: canonical.kind as AttachmentKind,
      };
      if (typeof canonical.durationMs === "number" && Number.isFinite(canonical.durationMs)) {
        attachment.durationMs = canonical.durationMs;
      }
      return attachment;
    }
    return null;
  }

  // Legacy shapes: { url, name, size, type } and { fileUrl, fileName, fileSize, fileType }
  const url = isHttpUrl(metadata.url)
    ? metadata.url
    : isHttpUrl(metadata.fileUrl)
      ? metadata.fileUrl
      : null;
  if (!url) return null;

  const rawName =
    typeof metadata.name === "string"
      ? metadata.name
      : typeof metadata.fileName === "string"
        ? metadata.fileName
        : "file";
  const name = sanitizeFileName(rawName);
  const size =
    typeof metadata.size === "number" && Number.isFinite(metadata.size)
      ? Math.max(0, metadata.size)
      : typeof metadata.fileSize === "number" && Number.isFinite(metadata.fileSize)
        ? Math.max(0, metadata.fileSize)
        : 0;
  const mime =
    typeof metadata.type === "string" && metadata.type
      ? metadata.type
      : typeof metadata.fileType === "string" && metadata.fileType
        ? metadata.fileType
        : "application/octet-stream";

  return {
    url,
    name,
    size,
    mime,
    kind: classifyMime(mime, name),
  };
}
