import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { files, messages, type Message as MessageRow } from "@/lib/db/schema";
import { toMessageDTO, toReplySnippet, type ReplySnippet } from "@/lib/api/serialize";
import type { MessageDTO } from "@/types/message";
import { deleteObjects } from "@/lib/r2/presign";

type Database = NonNullable<typeof db>;

export async function buildMessageDTOWithReply(
  database: Database,
  row: MessageRow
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

export async function cleanupMessageFiles(database: Database, messageId: string): Promise<void> {
  const attached = await database.query.files.findMany({
    where: eq(files.messageId, messageId),
  });
  if (attached.length > 0) {
    try {
      await deleteObjects(attached.map((file) => file.key));
    } catch (error) {
      console.warn("Could not delete file object from storage:", error);
    }
    await database.delete(files).where(eq(files.messageId, messageId));
  }
}

export function softDeleteValues(now: Date) {
  return {
    deletedAt: now,
    updatedAt: now,
    content: "",
    metadata: null,
    reactions: {},
    pollOptions: null,
    isPinned: 0,
    replyToId: null,
  };
}
