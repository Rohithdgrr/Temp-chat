import { NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { messages } from "@/lib/db/schema";
import { requireDb, requireActiveMember, requireActiveRoom } from "@/lib/api/room-auth";
import { handleApiError, noStoreJson } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import { uuidSchema } from "@/lib/validation";
import { buildMessageDTOWithReply, cleanupMessageFiles, softDeleteValues } from "@/lib/api/message-helpers";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string; id: string }> }
) {
  try {
    const database = requireDb();
    const { code, id } = await params;
    const room = await requireActiveRoom(code);
    if (!uuidSchema.safeParse(id).success) {
      throw new ApiError(404, "MESSAGE_NOT_FOUND", "Message not found");
    }

    let rawBody: unknown = {};
    try {
      rawBody = await request.json();
    } catch {
      rawBody = {};
    }
    const body = rawBody && typeof rawBody === "object" ? (rawBody as { userId?: unknown }) : {};
    const userId = typeof body.userId === "string" ? body.userId : undefined;
    if (userId !== undefined) {
      if (!uuidSchema.safeParse(userId).success) {
        throw new ApiError(400, "INVALID_INPUT", "Invalid userId");
      }
      await requireActiveMember(room.id, userId);
    }

    const message = await database.query.messages.findFirst({
      where: and(eq(messages.id, id), eq(messages.roomId, room.id), isNull(messages.deletedAt)),
    });
    if (!message) throw new ApiError(404, "MESSAGE_NOT_FOUND", "Message not found");

    const now = new Date();
    const views = (message.viewCount ?? 0) + 1;
    if ((message.maxViews ?? 0) > 0 && views >= (message.maxViews ?? 0)) {
      await database
        .update(messages)
        .set({ ...softDeleteValues(now), viewCount: views })
        .where(eq(messages.id, message.id));
      await cleanupMessageFiles(database, message.id);
      return noStoreJson({ deleted: true, views });
    }

    const updated = await database
      .update(messages)
      .set({ viewCount: views, updatedAt: now })
      .where(eq(messages.id, message.id))
      .returning();
    const saved = updated[0];
    return noStoreJson({
      deleted: false,
      views,
      message: saved ? await buildMessageDTOWithReply(database, saved) : null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
