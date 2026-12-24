export type MessageType =
  | "text"
  | "system"
  | "file"
  | "voice"
  | "poll"
  | "image"
  | "video"
  | "audio";

export type AttachmentKind = "image" | "video" | "audio" | "file";

export interface Attachment {
  fileId: string;
  name: string;
  size: number;
  mime: string;
  kind: AttachmentKind;
  durationMs?: number;
}

export interface LegacyAttachment {
  url: string;
  name: string;
  size: number;
  mime: string;
  kind: AttachmentKind;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
  voters: string[];
}

export interface PollMetadata {
  question: string;
  options: { id: string; text: string; votes: number }[];
  totalVotes: number;
}

export interface ReactionBucket {
  count: number;
  users: string[];
}

export type Reactions = Record<string, ReactionBucket>;

export interface MessageDTO {
  id: string;
  roomId: string;
  userId: string | null;
  clientId: string | null;
  senderName: string;
  type: MessageType;
  content: string;
  attachment: Attachment | LegacyAttachment | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  replyToId: string | null;
  replyTo?: Pick<MessageDTO, "id" | "senderName" | "content" | "type" | "attachment"> | null;
  reactions: Reactions;
  isPinned: boolean;
  isAnonymous: boolean;
  isBlurred: boolean;
  burnAfterReading: number;
  maxViews: number;
  viewCount: number;
  expiresAt: string | null;
  pollOptions: PollOption[] | null;
}

export interface MessageSyncTombstone {
  id: string;
  updatedAt: string;
  deletedAt: string;
}

export type SyncMessage = MessageDTO | MessageSyncTombstone;

export interface PresenceUser {
  id: string;
  nickname: string;
  lastTypingAt: string | null;
}

export interface RoomSyncResponse {
  cursor: string;
  serverTime: string;
  messages: SyncMessage[];
  users: PresenceUser[];
  room: { status: string; expiresAt: string };
}

// Backwards-compatible alias for existing imports while UI is migrated.
export type Message = MessageDTO;
