import { z } from "zod";
import { isValidCode, normalizeCode } from "@/lib/code-generator";
import { MAX_FILE_SIZE } from "@/lib/constants";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const uuidSchema = z.string().regex(UUID_REGEX, "Invalid id");

export const codeSchema = z
  .string()
  .transform((value) => normalizeCode(value))
  .refine((value) => isValidCode(value), { message: "Code must be 6 characters" });

export const nicknameSchema = z.string().trim().min(1, "Name is required").max(50);

export const expirySchema = z.number().int().min(60).max(10080);
export const maxUsersSchema = z.number().int().min(2).max(31);

export const createRoomSchema = z.object({
  nickname: nicknameSchema.optional().default("Guest"),
  expiryMinutes: expirySchema.optional().default(1440),
  maxUsers: maxUsersSchema.optional().default(31),
});

export const joinRoomSchema = z.object({
  code: codeSchema,
  nickname: nicknameSchema.optional().default("Guest"),
});

export const createMessageTypeSchema = z.enum([
  "text",
  "image",
  "video",
  "audio",
  "file",
  "voice",
]);

export const createMessageSchema = z
  .object({
    userId: uuidSchema,
    clientId: uuidSchema,
    type: createMessageTypeSchema.optional().default("text"),
    content: z.string().max(4000).optional().default(""),
    replyToId: uuidSchema.nullable().optional(),
    fileId: uuidSchema.optional(),
    durationMs: z.number().int().min(0).max(86_400_000).optional(),
  })
  .strict();

export const createFileSchema = z.object({
  name: z.string().trim().min(1).max(255),
  mime: z.string().trim().min(1).max(255).default("application/octet-stream"),
  size: z.number().int().min(1).max(MAX_FILE_SIZE),
  durationMs: z.number().int().min(0).max(86_400_000).optional(),
});

export const createShareFileSchema = z.object({
  name: z.string().trim().min(1).max(255),
  mime: z.string().trim().min(1).max(255).default("application/octet-stream"),
  size: z.number().int().min(1).max(MAX_FILE_SIZE),
});

export const reactSchema = z.object({
  emoji: z.string().trim().min(1).max(16),
  userId: uuidSchema,
});

export const pinSchema = z.object({
  userId: uuidSchema,
  pinned: z.boolean(),
});

export const typingSchema = z.object({
  userId: uuidSchema,
});

export const voteSchema = z.object({
  optionId: z.string().min(1).max(64),
  userId: uuidSchema,
});

export const deleteQuerySchema = z.object({
  userId: uuidSchema,
});

export const beforeQuerySchema = z.object({
  before: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(50),
});
