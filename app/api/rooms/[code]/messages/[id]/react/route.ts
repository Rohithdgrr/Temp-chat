import { NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { messages } from "@/lib/db/schema";
import { requireDb, requireActiveMember, requireActiveRoom } from "@/lib/api/room-auth";
import { handleApiError, noStoreJson, parseJson } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import { reactSchema, uuidSchema } from "@/lib/validation";
import { toggleReaction, type ReactionMap } from "@/lib/messages/reactions";
import { buildMessageDTOWithReply } from "@/lib/api/message-helpers";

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
    const { emoji, userId } = await parseJson(request, reactSchema);
    const member = await requireActiveMember(room.id, userId);

    const message = await database.query.messages.findFirst({
      where: and(eq(messages.id, id), eq(messages.roomId, room.id), isNull(messages.deletedAt)),
    });
    if (!message) throw new ApiError(404, "MESSAGE_NOT_FOUND", "Message not found");

    const nextReactions = toggleReaction(
      (message.reactions ?? {}) as ReactionMap,
      emoji,
      member.id
    );
    const now = new Date();
    const updated = await database
      .update(messages)
      .set({ reactions: nextReactions, updatedAt: now })
      .where(eq(messages.id, message.id))
      .returning();

    const saved = updated[0];
    if (!saved) throw new ApiError(404, "MESSAGE_NOT_FOUND", "Message not found");
    return noStoreJson(await buildMessageDTOWithReply(database, saved));
  } catch (error) {
    return handleApiError(error);
  }
}
