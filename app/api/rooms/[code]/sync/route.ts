import { NextRequest } from "next/server";
import { and, asc, desc, eq, gt, gte, inArray, isNull, or } from "drizzle-orm";
import { messages, users } from "@/lib/db/schema";
import { requireDb, requireActiveMember, requireActiveRoom } from "@/lib/api/room-auth";
import { handleApiError, noStoreJson } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import { uuidSchema } from "@/lib/validation";
import { PRESENCE_TTL_MS } from "@/lib/constants";
import {
  toMessageDTO,
  toPresenceUser,
  toReplySnippet,
  toSyncTombstone,
  type ReplySnippet,
} from "@/lib/api/serialize";
import type { SyncMessage } from "@/types/message";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const database = requireDb();
    const { code } = await params;
    const room = await requireActiveRoom(code);

    const searchParams = request.nextUrl.searchParams;
    const userIdRaw = searchParams.get("userId");
    const userIdParsed = uuidSchema.safeParse(userIdRaw);
    if (!userIdParsed.success) {
      throw new ApiError(400, "INVALID_INPUT", "userId is required");
    }
    const member = await requireActiveMember(room.id, userIdParsed.data);

    const afterRaw = searchParams.get("after");
    let after: Date | null = null;
    if (afterRaw) {
      const parsedDate = new Date(afterRaw);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new ApiError(400, "INVALID_INPUT", "after must be an ISO timestamp");
      }
      after = parsedDate;
    }

    const now = new Date();
    const touchPresence =
      !member.lastSeenAt ||
      now.getTime() - new Date(member.lastSeenAt).getTime() > 10_000;
    if (touchPresence) {
      await database
        .update(users)
        .set({ lastSeenAt: now })
        .where(eq(users.id, member.id));
    }

    let rows;
    if (after) {
      // 2 second overlap protects against commit-time races; clients upsert by id/updatedAt.
      const windowStart = new Date(after.getTime() - 2000);
      rows = await database.query.messages.findMany({
        where: and(eq(messages.roomId, room.id), gte(messages.updatedAt, windowStart)),
        orderBy: [asc(messages.updatedAt), asc(messages.id)],
        limit: 200,
      });
    } else {
      const latest = await database.query.messages.findMany({
        where: and(eq(messages.roomId, room.id), isNull(messages.deletedAt)),
        orderBy: [desc(messages.createdAt), desc(messages.id)],
        limit: 50,
      });
      rows = [...latest].reverse();
    }

    const hasMore = !!after && rows.length === 200;
    const serverTime = new Date().toISOString();

    const liveRows = rows.filter((row) => !row.deletedAt);
    const replyIds = Array.from(
      new Set(
        liveRows
          .map((row) => row.replyToId)
          .filter((id): id is string => !!id && !liveRows.some((r) => r.id === id))
      )
    );
    const replyMap = new Map<string, ReplySnippet>();
    if (replyIds.length > 0) {
      const replyRows = await database.query.messages.findMany({
        where: inArray(messages.id, replyIds),
      });
      for (const replyRow of replyRows) {
        if (!replyRow.deletedAt) replyMap.set(replyRow.id, toReplySnippet(replyRow));
      }
    }
    const localSnippets = new Map<string, ReplySnippet>();
    for (const row of liveRows) localSnippets.set(row.id, toReplySnippet(row));

    const syncMessages: SyncMessage[] = rows.map((row) => {
      if (row.deletedAt) return toSyncTombstone(row);
      const replyTo = row.replyToId
        ? localSnippets.get(row.replyToId) ?? replyMap.get(row.replyToId) ?? null
        : null;
      return toMessageDTO(row, replyTo);
    });

    const activeCutoff = new Date(now.getTime() - PRESENCE_TTL_MS);
    const activeUsers = await database.query.users.findMany({
      where: and(
        eq(users.roomId, room.id),
        isNull(users.leftAt),
        or(isNull(users.lastSeenAt), gt(users.lastSeenAt, activeCutoff))
      ),
      orderBy: [asc(users.joinedAt)],
    });

    const cursor = hasMore
      ? (syncMessages[syncMessages.length - 1]?.updatedAt ?? serverTime)
      : serverTime;

    return noStoreJson({
      cursor,
      serverTime,
      hasMore,
      messages: syncMessages,
      users: activeUsers.map(toPresenceUser),
      room: {
        status: room.status,
        expiresAt: new Date(room.expiresAt).toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
