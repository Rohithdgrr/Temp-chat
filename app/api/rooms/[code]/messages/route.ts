import { NextRequest } from "next/server";
import { and, desc, eq, gt, isNull, lt, or } from "drizzle-orm";
import { files, messages } from "@/lib/db/schema";
import { db } from "@/lib/db";
import { requireDb, requireActiveMember, requireActiveRoom } from "@/lib/api/room-auth";
import { handleApiError, noStoreJson, parseJson } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import {
  beforeQuerySchema,
  createMessageSchema,
} from "@/lib/validation";
import { toMessageDTO, toReplySnippet, type ReplySnippet } from "@/lib/api/serialize";
import { hydrateMessages } from "@/lib/rooms/bootstrap";
import { headUploadedObject } from "@/lib/r2/presign";
import type { Attachment, AttachmentKind, MessageDTO, MessageType } from "@/types/message";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const database = requireDb();
    const { code } = await params;
    const room = await requireActiveRoom(code);

    const rawQuery: Record<string, string> = {};
    request.nextUrl.searchParams.forEach((value, key) => {
      rawQuery[key] = value;
    });
    const parsed = beforeQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new ApiError(400, "INVALID_INPUT", "Invalid query", parsed.error.flatten());
    }
    const { before, limit } = parsed.data;
    const now = new Date();

    const conditions = [
      eq(messages.roomId, room.id),
      isNull(messages.deletedAt),
      or(isNull(messages.expiresAt), gt(messages.expiresAt, now)),
    ];
    if (before) conditions.push(lt(messages.createdAt, new Date(before)));

    const rows = await database.query.messages.findMany({
      where: and(...conditions),
      orderBy: [desc(messages.createdAt), desc(messages.id)],
      limit: limit + 1,
    });

    const hasMore = rows.length > limit;
    const pageRows = rows.slice(0, limit).reverse();
    const hydrated = await hydrateMessages(database, pageRows);
    const oldest = hydrated[0] ?? null;

    return noStoreJson({
      messages: hydrated,
      hasMore,
      nextBefore: hasMore && oldest ? oldest.createdAt : null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

const ATTACHMENT_KINDS: AttachmentKind[] = ["image", "video", "audio", "file"];

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const database = requireDb();
    const { code } = await params;
    const room = await requireActiveRoom(code);
    const input = await parseJson(request, createMessageSchema);
    const member = await requireActiveMember(room.id, input.userId);

    // Idempotent replay: same clientId in the same room returns the existing message.
    const existing = await database.query.messages.findFirst({
      where: and(eq(messages.roomId, room.id), eq(messages.clientId, input.clientId)),
    });
    if (existing) {
      return noStoreJson(await buildDTOWithReply(database, existing), { status: 200 });
    }

    let replyRow = null;
    if (input.replyToId) {
      const target = await database.query.messages.findFirst({
        where: and(eq(messages.id, input.replyToId), eq(messages.roomId, room.id)),
      });
      if (!target || target.deletedAt) {
        throw new ApiError(400, "INVALID_REPLY", "The message being replied to is unavailable");
      }
      replyRow = target;
    }

    let messageType: MessageType = "text";
    let content = (input.content ?? "").trim();
    let metadata: Record<string, unknown> | null = null;
    let pendingFile: typeof files.$inferSelect | null = null;

    if (input.fileId) {
      const file = await database.query.files.findFirst({
        where: and(eq(files.id, input.fileId), eq(files.roomId, room.id)),
      });
      if (!file) throw new ApiError(404, "FILE_NOT_FOUND", "File not found");
      if (file.userId !== member.id) {
        throw new ApiError(403, "NOT_YOUR_FILE", "You cannot attach this file");
      }
      if (file.status === "attached") {
        throw new ApiError(409, "FILE_ALREADY_SENT", "This file has already been sent");
      }
      if (!ATTACHMENT_KINDS.includes(file.kind as AttachmentKind)) {
        throw new ApiError(500, "INVALID_FILE_KIND", "Stored file has an invalid kind");
      }

      const head = await headUploadedObject(file.key);
      if (head.size !== file.size) {
        throw new ApiError(
          422,
          "UPLOAD_SIZE_MISMATCH",
          "Uploaded file size does not match. Please upload again."
        );
      }

      const kind = file.kind as AttachmentKind;
      const attachment: Attachment = {
        fileId: file.id,
        name: file.name,
        size: file.size,
        mime: file.mime,
        kind,
      };
      if (typeof input.durationMs === "number" && input.durationMs > 0) {
        attachment.durationMs = input.durationMs;
      }
      messageType = input.type === "voice" && kind === "audio" ? "voice" : kind;
      content = content || file.name;
      metadata = { attachment };
      pendingFile = file;
    } else {
      if (input.type !== "text") {
        throw new ApiError(400, "INVALID_MESSAGE_TYPE", "Attachments require a fileId");
      }
      if (!content) throw new ApiError(400, "EMPTY_MESSAGE", "Message cannot be empty");
      messageType = "text";
    }

    const now = new Date();
    let saved;
    try {
      const inserted = await database
        .insert(messages)
        .values({
          roomId: room.id,
          userId: member.id,
          clientId: input.clientId,
          senderName: member.nickname,
          type: messageType,
          content,
          metadata,
          replyToId: input.replyToId ?? null,
          reactions: {},
          updatedAt: now,
        })
        .returning();
      saved = inserted[0];
    } catch (error) {
      // A concurrent retry with the same clientId may have inserted first.
      const raced = await database.query.messages.findFirst({
        where: and(eq(messages.roomId, room.id), eq(messages.clientId, input.clientId)),
      });
      if (raced) {
        return noStoreJson(await buildDTOWithReply(database, raced), { status: 200 });
      }
      throw error;
    }

    if (pendingFile) {
      await database
        .update(files)
        .set({ status: "attached", messageId: saved.id, completedAt: now })
        .where(eq(files.id, pendingFile.id));
    }

    const replySnippet: ReplySnippet | null = replyRow ? toReplySnippet(replyRow) : null;
    return noStoreJson(toMessageDTO(saved, replySnippet), { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

async function buildDTOWithReply(
  database: NonNullable<typeof db>,
  row: typeof messages.$inferSelect
): Promise<MessageDTO> {
  let replyTo: ReplySnippet | null = null;
  if (row.replyToId) {
    const target = await database.query.messages.findFirst({
      where: eq(messages.id, row.replyToId),
    });
    if (target && !target.deletedAt) replyTo = toReplySnippet(target);
  }
  return toMessageDTO(row, replyTo);
}

