import crypto from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { ApiError } from "@/lib/api/errors";
import { isInlineSafeMime } from "@/lib/files/classify";
import { contentDisposition } from "@/lib/files/name";
import {
  DOWNLOAD_URL_TTL_SECONDS,
  MAX_FILE_SIZE,
  UPLOAD_URL_TTL_SECONDS,
} from "@/lib/constants";

/**
 * Local disk storage for development when Cloudflare R2 is not configured.
 * It mirrors the R2 presign/head/download/delete surface so the rest of the
 * app does not need to know which backend is active.
 */

const DEFAULT_LOCAL_STORAGE_DIR = ".local-storage";
const TOKEN_SECRET_FALLBACK = "tempchat-local-storage-dev-secret";

export function isLocalStorageEnabled(): boolean {
  if (process.env.LOCAL_STORAGE_DIR?.trim()) return true;
  return process.env.NODE_ENV !== "production";
}

export function localStorageRoot(): string {
  const configured = process.env.LOCAL_STORAGE_DIR?.trim();
  return path.resolve(process.cwd(), configured || DEFAULT_LOCAL_STORAGE_DIR);
}

function signingSecret(): string {
  return (
    process.env.STORAGE_SIGNING_SECRET ||
    process.env.CRON_SECRET ||
    TOKEN_SECRET_FALLBACK
  );
}

function signature(payload: string): string {
  return crypto.createHmac("sha256", signingSecret()).update(payload).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const aBuffer = Buffer.from(a);
  const bBuffer = Buffer.from(b);
  if (aBuffer.length !== bBuffer.length) return false;
  return crypto.timingSafeEqual(aBuffer, bBuffer);
}

function isExpired(expires: string): boolean {
  if (!/^\d+$/.test(expires)) return true;
  return Number(expires) < Math.floor(Date.now() / 1000);
}

/** Maps any storage key to a safe flat path on every OS (no user-supplied path chars). */
function localPathFor(key: string): string {
  if (!key || key.length > 1024) {
    throw new ApiError(400, "INVALID_FILE_KEY", "Invalid file key");
  }
  const digest = crypto.createHash("sha256").update(key).digest("hex");
  return path.join(localStorageRoot(), digest.slice(0, 2), digest);
}

export function createLocalUploadTarget(args: {
  key: string;
  mime: string;
}): { uploadUrl: string; headers: Record<string, string> } {
  const expires = String(Math.floor(Date.now() / 1000) + UPLOAD_URL_TTL_SECONDS);
  const token = signature(["upload", args.key, args.mime, expires].join("\n"));
  const params = new URLSearchParams({
    key: args.key,
    mime: args.mime,
    expires,
    token,
  });
  return {
    uploadUrl: `/api/storage/upload?${params.toString()}`,
    headers: { "Content-Type": args.mime },
  };
}

export function createLocalDownloadUrl(args: {
  key: string;
  name: string;
  disposition: "inline" | "attachment";
  mime: string;
  baseUrl?: string;
}): string {
  const disposition =
    args.disposition === "inline" && isInlineSafeMime(args.mime)
      ? "inline"
      : "attachment";
  const expires = String(
    Math.floor(Date.now() / 1000) + DOWNLOAD_URL_TTL_SECONDS
  );
  const token = signature(
    ["download", args.key, args.name, disposition, args.mime, expires].join("\n")
  );
  const params = new URLSearchParams({
    key: args.key,
    name: args.name,
    disposition,
    mime: args.mime,
    expires,
    token,
  });
  const origin = (
    args.baseUrl ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
  return `${origin}/api/storage/object?${params.toString()}`;
}

export async function writeLocalUpload(args: {
  key: string | null;
  mime: string | null;
  expires: string | null;
  token: string | null;
  body: ReadableStream<Uint8Array> | null;
}): Promise<void> {
  const key = args.key ?? "";
  const mime = args.mime ?? "";
  const expires = args.expires ?? "";
  const token = args.token ?? "";
  const expected = signature(["upload", key, mime, expires].join("\n"));
  if (!token || !safeEqual(token, expected)) {
    throw new ApiError(403, "INVALID_UPLOAD_TOKEN", "Invalid upload token");
  }
  if (isExpired(expires)) {
    throw new ApiError(410, "UPLOAD_URL_EXPIRED", "Upload link has expired");
  }
  if (!args.body) {
    throw new ApiError(400, "EMPTY_UPLOAD", "Upload body is empty");
  }

  const filePath = localPathFor(key);
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  let received = 0;

  const limiter = new Transform({
    transform(chunk: Buffer | Uint8Array, _encoding, callback) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      received += buffer.length;
      if (received > MAX_FILE_SIZE) {
        callback(new ApiError(413, "FILE_TOO_LARGE", "File exceeds the 200 MB limit"));
        return;
      }
      callback(null, buffer);
    },
  });

  try {
    const source = Readable.fromWeb(
      args.body as unknown as import("node:stream/web").ReadableStream<Uint8Array>
    );
    await pipeline(source, limiter, createWriteStream(tempPath));
    if (received <= 0) {
      throw new ApiError(400, "EMPTY_UPLOAD", "Uploaded file is empty");
    }
    await rm(filePath, { force: true });
    await rename(tempPath, filePath);
  } catch (error) {
    await rm(tempPath, { force: true }).catch(() => {});
    throw error;
  }
}

export async function headLocalObject(key: string): Promise<{
  size: number;
  contentType: string | null;
}> {
  try {
    const info = await stat(localPathFor(key));
    if (!info.isFile()) throw new Error("Not a file");
    return { size: info.size, contentType: null };
  } catch {
    throw new ApiError(422, "UPLOAD_NOT_FOUND", "Uploaded file was not found in storage");
  }
}

export interface LocalDownloadInfo {
  filePath: string;
  size: number;
  contentType: string;
  contentDispositionHeader: string;
}

export async function resolveLocalDownload(args: {
  key: string | null;
  name: string | null;
  disposition: string | null;
  mime: string | null;
  expires: string | null;
  token: string | null;
}): Promise<LocalDownloadInfo> {
  const key = args.key ?? "";
  const name = args.name ?? "download";
  const rawDisposition = args.disposition === "inline" ? "inline" : "attachment";
  const mime = args.mime ?? "application/octet-stream";
  const expires = args.expires ?? "";
  const token = args.token ?? "";
  const expected = signature(
    ["download", key, name, rawDisposition, mime, expires].join("\n")
  );
  if (!token || !safeEqual(token, expected)) {
    throw new ApiError(403, "INVALID_DOWNLOAD_TOKEN", "Invalid download token");
  }
  if (isExpired(expires)) {
    throw new ApiError(410, "DOWNLOAD_URL_EXPIRED", "Download link has expired");
  }

  const disposition =
    rawDisposition === "inline" && isInlineSafeMime(mime) ? "inline" : "attachment";
  const filePath = localPathFor(key);
  let info;
  try {
    info = await stat(filePath);
  } catch {
    throw new ApiError(404, "FILE_NOT_FOUND", "File not found");
  }
  if (!info.isFile()) {
    throw new ApiError(404, "FILE_NOT_FOUND", "File not found");
  }

  return {
    filePath,
    size: info.size,
    contentType: disposition === "inline" ? mime : "application/octet-stream",
    contentDispositionHeader: contentDisposition(name, disposition),
  };
}

export async function deleteLocalObjects(keys: string[]): Promise<number> {
  let deleted = 0;
  for (const key of keys) {
    try {
      await unlink(localPathFor(key));
      deleted += 1;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        console.warn("Could not delete local object:", error);
      }
    }
  }
  return deleted;
}

export function createLocalReadStream(filePath: string, range?: { start: number; end: number }) {
  return createReadStream(filePath, range);
}
