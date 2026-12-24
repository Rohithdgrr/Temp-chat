import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { isR2Configured, R2_BUCKET, r2Client } from "./client";
import { sanitizeFileName, contentDisposition } from "@/lib/files/name";
import { isInlineSafeMime } from "@/lib/files/classify";
import { ApiError } from "@/lib/api/errors";
import { DOWNLOAD_URL_TTL_SECONDS, UPLOAD_URL_TTL_SECONDS } from "@/lib/constants";

function requireR2(): string {
  if (!isR2Configured || !R2_BUCKET) {
    throw new ApiError(503, "STORAGE_NOT_CONFIGURED", "File storage is not configured");
  }
  return R2_BUCKET;
}

export function roomFileKey(roomId: string, fileId: string, name: string): string {
  return `rooms/${roomId}/${fileId}/${sanitizeFileName(name)}`;
}

export function shareFileKey(fileId: string, name: string): string {
  return `share/${fileId}/${sanitizeFileName(name)}`;
}

export async function createUploadTarget(args: {
  key: string;
  mime: string;
}): Promise<{ uploadUrl: string; headers: Record<string, string> }> {
  const bucket = requireR2();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: args.key,
    ContentType: args.mime,
  });
  const uploadUrl = await getSignedUrl(r2Client, command, {
    expiresIn: UPLOAD_URL_TTL_SECONDS,
  });
  return { uploadUrl, headers: { "Content-Type": args.mime } };
}

export async function headUploadedObject(key: string): Promise<{
  size: number;
  contentType: string | null;
}> {
  const bucket = requireR2();
  try {
    const result = await r2Client.send(
      new HeadObjectCommand({ Bucket: bucket, Key: key })
    );
    return {
      size: Number(result.ContentLength ?? 0),
      contentType: result.ContentType ?? null,
    };
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata
      ?.httpStatusCode;
    if (status === 404 || (error as { name?: string })?.name === "NotFound") {
      throw new ApiError(422, "UPLOAD_NOT_FOUND", "Uploaded file was not found in storage");
    }
    throw error;
  }
}

export async function createDownloadUrl(args: {
  key: string;
  name: string;
  disposition: "inline" | "attachment";
  mime: string;
}): Promise<string> {
  const bucket = requireR2();
  const inline = args.disposition === "inline" && isInlineSafeMime(args.mime);
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: args.key,
    ResponseContentDisposition: contentDisposition(
      args.name,
      inline ? "inline" : "attachment"
    ),
    ResponseContentType: inline ? args.mime : "application/octet-stream",
  });
  return getSignedUrl(r2Client, command, { expiresIn: DOWNLOAD_URL_TTL_SECONDS });
}

export async function deleteObjects(keys: string[]): Promise<number> {
  if (keys.length === 0) return 0;
  const bucket = requireR2();
  let deleted = 0;
  for (let i = 0; i < keys.length; i += 1000) {
    const batch = keys.slice(i, i + 1000);
    const result = await r2Client.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
      })
    );
    deleted += result.Deleted?.length ?? batch.length;
  }
  return deleted;
}
