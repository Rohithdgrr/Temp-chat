import { NextRequest } from "next/server";
import { and, eq, gte, sql } from "drizzle-orm";
import { files } from "@/lib/db/schema";
import { requireDb, requireActiveMember, requireActiveRoom } from "@/lib/api/room-auth";
import { handleApiError, noStoreJson, parseJson } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import { createFileSchema, uuidSchema } from "@/lib/validation";
import { classifyMime } from "@/lib/files/classify";
import { sanitizeFileName } from "@/lib/files/name";
import { createUploadTarget, roomFileKey } from "@/lib/r2/presign";

export const dynamic = "force-dynamic";

const createFileRequestSchema = createFileSchema.extend({
  userId: uuidSchema,
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const database = requireDb();
    const { code } = await params;
    const room = await requireActiveRoom(code);
    const input = await parseJson(request, createFileRequestSchema);
    const member = await requireActiveMember(room.id, input.userId);

    const oneMinuteAgo = new Date(Date.now() - 60_000);
    const recentCountResult = await database
      .select({ count: sql<number>`count(*)::int` })
      .from(files)
      .where(and(eq(files.userId, member.id), gte(files.createdAt, oneMinuteAgo)));
    if (Number(recentCountResult[0]?.count ?? 0) >= 10) {
      throw new ApiError(429, "RATE_LIMITED", "Too many uploads. Please wait a moment.");
    }

    const pendingResult = await database
      .select({ count: sql<number>`count(*)::int` })
      .from(files)
      .where(and(eq(files.userId, member.id), eq(files.status, "pending")));
    if (Number(pendingResult[0]?.count ?? 0) >= 10) {
      throw new ApiError(429, "TOO_MANY_PENDING", "You have too many unfinished uploads.");
    }

    const name = sanitizeFileName(input.name);
    const mime = input.mime || "application/octet-stream";
    const kind = classifyMime(mime, name);
    const fileId = crypto.randomUUID();
    const key = roomFileKey(room.id, fileId, name);

    const now = new Date();
    const roomExpires = new Date(room.expiresAt);
    const expiresAt = roomExpires.getTime() > now.getTime() ? roomExpires : new Date(now.getTime() + 3600_000);

    await database.insert(files).values({
      id: fileId,
      roomId: room.id,
      userId: member.id,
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
          fileId,
          uploadUrl: target.uploadUrl,
          headers: target.headers,
          expiresAt: expiresAt.toISOString(),
        },
        { status: 201 }
      );
    } catch (error) {
      await database.delete(files).where(eq(files.id, fileId));
      throw error;
    }
  } catch (error) {
    return handleApiError(error);
  }
}
