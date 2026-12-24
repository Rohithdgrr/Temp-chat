import { NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { messages } from "@/lib/db/schema";
import { requireDb, requireActiveMember, requireActiveRoom } from "@/lib/api/room-auth";
import { handleApiError, noStoreJson, parseJson } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import { uuidSchema, voteSchema } from "@/lib/validation";
import { buildMessageDTOWithReply } from "@/lib/api/message-helpers";
import type { PollOption } from "@/types/message";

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
    const { optionId, userId } = await parseJson(request, voteSchema);
    const member = await requireActiveMember(room.id, userId);

    const message = await database.query.messages.findFirst({
      where: and(eq(messages.id, id), eq(messages.roomId, room.id), isNull(messages.deletedAt)),
    });
    if (!message) throw new ApiError(404, "MESSAGE_NOT_FOUND", "Message not found");

    const rawOptions = Array.isArray(message.pollOptions)
      ? (message.pollOptions as PollOption[])
      : [];
    if (!rawOptions.some((opt) => opt.id === optionId)) {
      throw new ApiError(400, "INVALID_OPTION", "Poll option not found");
    }

    const selectedHasVote = rawOptions
      .find((opt) => opt.id === optionId)
      ?.voters?.includes(member.id);

    const updatedOptions: PollOption[] = rawOptions.map((opt) => {
      const voters = Array.isArray(opt.voters) ? opt.voters : [];
      let nextVoters: string[];
      if (selectedHasVote) {
        nextVoters = voters.filter((v) => v !== member.id);
      } else {
        nextVoters = voters.filter((v) => v !== member.id);
        if (opt.id === optionId) nextVoters.push(member.id);
      }
      return { ...opt, voters: nextVoters, votes: nextVoters.length };
    });

    const updated = await database
      .update(messages)
      .set({ pollOptions: updatedOptions, updatedAt: new Date() })
      .where(eq(messages.id, message.id))
      .returning();
    const saved = updated[0];
    if (!saved) throw new ApiError(404, "MESSAGE_NOT_FOUND", "Message not found");
    return noStoreJson(await buildMessageDTOWithReply(database, saved));
  } catch (error) {
    return handleApiError(error);
  }
}
