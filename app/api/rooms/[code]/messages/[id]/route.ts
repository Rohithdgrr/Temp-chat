import { NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { messages } from "@/lib/db/schema";
import { requireDb, requireActiveMember, requireActiveRoom } from "@/lib/api/room-auth";
import { handleApiError, noStoreJson } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import { deleteQuerySchema, uuidSchema } from "@/lib/validation";
import { cleanupMessageFiles, softDeleteValues } from "@/lib/api/message-helpers";

export const dynamic = "force-dynamic";

export async function DELETE(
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

    const rawQuery: Record<string, string> = {};
    request.nextUrl.searchParams.forEach((value, key) => {
      rawQuery[key] = value;
    });
    const parsed = deleteQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new ApiError(400, "INVALID_INPUT", "userId is required", parsed.error.flatten());
    }
    const member = await requireActiveMember(room.id, parsed.data.userId);

    const message = await database.query.messages.findFirst({
      where: and(
        eq(messages.id, id),
        eq(messages.roomId, room.id),
        isNull(messages.deletedAt)
      ),
    });
    if (!message) throw new ApiError(404, "MESSAGE_NOT_FOUND", "Message not found");

    const isOwn = message.userId === member.id;
    const isAnonymous = message.isAnonymous === 1 && message.userId === null;
    if (!isOwn && !isAnonymous) {
      throw new ApiError(403, "NOT_YOUR_MESSAGE", "You can only delete your own messages");
    }

    const now = new Date();
    await database
      .update(messages)
      .set(softDeleteValues(now))
      .where(eq(messages.id, message.id));

    await cleanupMessageFiles(database, message.id);

    return noStoreJson({ id: message.id, deletedAt: now.toISOString() });
  } catch (error) {
    return handleApiError(error);
  }
}
