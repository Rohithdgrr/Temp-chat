import { Readable } from "node:stream";
import { NextRequest } from "next/server";
import { handleApiError } from "@/lib/api/http";
import {
  createLocalReadStream,
  resolveLocalDownload,
} from "@/lib/storage/local";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function parseRange(
  header: string,
  size: number
): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return null;
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return null;

  let start: number;
  let end: number;
  if (!rawStart) {
    const suffix = Number(rawEnd);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(rawStart);
    end = rawEnd ? Math.min(Number(rawEnd), size - 1) : size - 1;
  }
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start > end ||
    start >= size
  ) {
    return null;
  }
  return { start, end };
}

export async function GET(request: NextRequest) {
  try {
    const search = request.nextUrl.searchParams;
    const info = await resolveLocalDownload({
      key: search.get("key"),
      name: search.get("name"),
      disposition: search.get("disposition"),
      mime: search.get("mime"),
      expires: search.get("expires"),
      token: search.get("token"),
    });

    const headers = new Headers({
      "Content-Type": info.contentType,
      "Content-Disposition": info.contentDispositionHeader,
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });

    const rangeHeader = request.headers.get("range");
    if (!rangeHeader) {
      headers.set("Content-Length", String(info.size));
      const stream = Readable.toWeb(
        createLocalReadStream(info.filePath)
      ) as unknown as ReadableStream<Uint8Array>;
      return new Response(stream, { status: 200, headers });
    }

    const range = parseRange(rangeHeader, info.size);
    if (!range) {
      headers.set("Content-Range", `bytes */${info.size}`);
      return new Response(null, { status: 416, headers });
    }

    headers.set("Content-Range", `bytes ${range.start}-${range.end}/${info.size}`);
    headers.set("Content-Length", String(range.end - range.start + 1));
    const stream = Readable.toWeb(
      createLocalReadStream(info.filePath, range)
    ) as unknown as ReadableStream<Uint8Array>;
    return new Response(stream, { status: 206, headers });
  } catch (error) {
    return handleApiError(error);
  }
}
