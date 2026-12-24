import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { shareFiles } from "@/lib/db/schema";
import { requireDb } from "@/lib/api/room-auth";
import { handleApiError, noStoreJson, parseJson } from "@/lib/api/http";
import { createShareFileSchema } from "@/lib/validation";
import { classifyMime } from "@/lib/files/classify";
import { sanitizeFileName } from "@/lib/files/name";
import { createUploadTarget, shareFileKey } from "@/lib/r2/presign";
import { SHARE_EXPIRY_DAYS } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const database = requireDb();
    const input = await parseJson(request, createShareFileSchema);
    const name = sanitizeFileName(input.name);
    const mime = input.mime || "application/octet-stream";
    const kind = classifyMime(mime, name);
    const id = crypto.randomUUID();
    const key = shareFileKey(id, name);
    const expiresAt = new Date(Date.now() + SHARE_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    await database.insert(shareFiles).values({
      id,
      key,
      name,
      size: input.size,
      mime,
      kind,
      status: "pending",
      expiresAt,
    });

    try {
      const target = await createUploadTarget({ key, mime });
      return noStoreJson(
        {
          id,
          uploadUrl: target.uploadUrl,
          headers: target.headers,
          expiresAt: expiresAt.toISOString(),
        },
        { status: 201 }
      );
    } catch (error) {
      await database.delete(shareFiles).where(eq(shareFiles.id, id));
      throw error;
    }
  } catch (error) {
    return handleApiError(error);
  }
}
