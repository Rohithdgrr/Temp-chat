import { and, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { messages, rooms, type Message as MessageRow } from "@/lib/db/schema";
import { normalizeCode, isValidCode } from "@/lib/code-generator";
import { isRoomExpired } from "@/lib/api/room-auth";
import { toMessageDTO, toReplySnippet, type ReplySnippet } from "@/lib/api/serialize";
import type { MessageDTO } from "@/types/message";

type Database = NonNullable<typeof db>;

export async function hydrateMessages(
  database: Database,
  rows: MessageRow[]
): Promise<MessageDTO[]> {
  if (rows.length === 0) return [];
  const rowIds = new Set(rows.map((row) => row.id));
  const replyIds = Array.from(
    new Set(
      rows
        .map((row) => row.replyToId)
        .filter((id): id is string => !!id && !rowIds.has(id))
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
  for (const row of rows) localSnippets.set(row.id, toReplySnippet(row));

  return rows.map((row) => {
    const replyTo = row.replyToId
      ? localSnippets.get(row.replyToId) ??
        replyMap.get(row.replyToId) ??
        null
      : null;
    return toMessageDTO(row, replyTo);
  });
}

export type RoomBootstrap =
  | { status: "not_configured" }
  | { status: "not_found" }
  | { status: "expired" }
  | {
      status: "ok";
      room: { code: string; expiresAt: string; status: string };
      messages: MessageDTO[];
      cursor: string;
      hasMore: boolean;
    };

export async function loadRoomBootstrap(codeInput: string): Promise<RoomBootstrap> {
  if (!db) return { status: "not_configured" };
  const code = normalizeCode(codeInput);
  if (!isValidCode(code)) return { status: "not_found" };

  const room = await db.query.rooms.findFirst({ where: eq(rooms.code, code) });
  if (!room) return { status: "not_found" };
  if (isRoomExpired(room)) return { status: "expired" };

  const now = new Date();
  const rows = await db.query.messages.findMany({
    where: and(
      eq(messages.roomId, room.id),
      isNull(messages.deletedAt),
      or(isNull(messages.expiresAt), gt(messages.expiresAt, now))
    ),
    orderBy: [desc(messages.createdAt), desc(messages.id)],
    limit: 50,
  });

  const chronological = [...rows].reverse();
  const hydrated = await hydrateMessages(db, chronological);
  const cursor = new Date().toISOString();

  return {
    status: "ok",
    room: {
      code: room.code,
      expiresAt: new Date(room.expiresAt).toISOString(),
      status: room.status,
    },
    messages: hydrated,
    cursor,
    hasMore: rows.length === 50,
  };
}

export function sortMessagesChronologically(list: MessageDTO[]): MessageDTO[] {
  return [...list].sort((a, b) => {
    const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

