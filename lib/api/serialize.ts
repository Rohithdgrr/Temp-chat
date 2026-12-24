import type { Message as MessageRow, User as UserRow } from "@/lib/db/schema";
import type {
  MessageDTO,
  MessageType,
  PollOption,
  ReactionBucket,
  Reactions,
} from "@/types/message";
import { normalizeAttachment } from "@/lib/messages/normalize";

function toISO(value: Date | string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function normalizeReactions(value: unknown): Reactions {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Reactions = {};
  for (const [emoji, bucket] of Object.entries(value as Record<string, unknown>)) {
    if (!bucket || typeof bucket !== "object") continue;
    const candidate = bucket as Partial<ReactionBucket>;
    if (!Array.isArray(candidate.users)) continue;
    const users = candidate.users.filter((id): id is string => typeof id === "string");
    if (users.length > 0) result[emoji] = { count: users.length, users };
  }
  return result;
}

function normalizePollOptions(value: unknown): PollOption[] | null {
  if (!Array.isArray(value)) return null;
  const options = value
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      id: String(item.id ?? ""),
      text: String(item.text ?? ""),
      votes: typeof item.votes === "number" ? item.votes : 0,
      voters: Array.isArray(item.voters)
        ? item.voters.filter((v): v is string => typeof v === "string")
        : [],
    }));
  return options.length > 0 ? options : null;
}

export type ReplySnippet = Pick<
  MessageDTO,
  "id" | "senderName" | "content" | "type" | "attachment"
>;

export function toReplySnippet(row: MessageRow): ReplySnippet {
  return {
    id: row.id,
    senderName: row.senderName,
    content: row.content,
    type: row.type as MessageType,
    attachment: normalizeAttachment(row.metadata),
  };
}

export function toMessageDTO(row: MessageRow, replyTo?: ReplySnippet | null): MessageDTO {
  return {
    id: row.id,
    roomId: row.roomId,
    userId: row.userId,
    clientId: row.clientId ?? null,
    senderName: row.senderName,
    type: row.type as MessageType,
    content: row.content,
    attachment: normalizeAttachment(row.metadata),
    createdAt: toISO(row.createdAt)!,
    updatedAt: toISO(row.updatedAt) ?? toISO(row.createdAt)!,
    deletedAt: toISO(row.deletedAt),
    replyToId: row.replyToId ?? null,
    replyTo: replyTo ?? null,
    reactions: normalizeReactions(row.reactions),
    isPinned: row.isPinned === 1,
    isAnonymous: row.isAnonymous === 1,
    isBlurred: row.isBlurred === 1,
    burnAfterReading: row.burnAfterReading ?? 0,
    maxViews: row.maxViews ?? 0,
    viewCount: row.viewCount ?? 0,
    expiresAt: toISO(row.expiresAt),
    pollOptions: normalizePollOptions(row.pollOptions),
  };
}

export function toPresenceUser(row: UserRow) {
  return {
    id: row.id,
    nickname: row.nickname,
    lastTypingAt: toISO(row.lastTypingAt),
  };
}

export function toSyncTombstone(row: Pick<MessageRow, "id" | "updatedAt" | "deletedAt">) {
  return {
    id: row.id,
    updatedAt: toISO(row.updatedAt) ?? new Date(0).toISOString(),
    deletedAt: toISO(row.deletedAt) ?? new Date(0).toISOString(),
  };
}
