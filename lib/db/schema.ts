import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  integer,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const rooms = pgTable("rooms", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: varchar("code", { length: 6 }).unique().notNull(),
  status: varchar("status", { length: 20 }).default("waiting").notNull(),
  maxUsers: integer("max_users").default(31).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
}, (table) => ({
  codeIdx: index("rooms_code_idx").on(table.code),
}));

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id").references(() => rooms.id, { onDelete: "cascade" }).notNull(),
  nickname: varchar("nickname", { length: 50 }).notNull(),
  joinedAt: timestamp("joined_at").defaultNow().notNull(),
  leftAt: timestamp("left_at"),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  lastTypingAt: timestamp("last_typing_at", { withTimezone: true }),
}, (table) => ({
  activeIdx: index("users_room_active_idx").on(table.roomId, table.leftAt),
}));

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id").references(() => rooms.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  clientId: uuid("client_id"),
  senderName: varchar("sender_name", { length: 50 }).notNull(),
  type: varchar("type", { length: 20 }).default("text").notNull(),
  content: text("content").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  replyToId: uuid("reply_to_id"),
  burnAfterReading: integer("burn_after_reading").default(0),
  maxViews: integer("max_views").default(0),
  viewCount: integer("view_count").default(0),
  expiresAt: timestamp("expires_at"),
  reactions: jsonb("reactions").default({}),
  isAnonymous: integer("is_anonymous").default(0),
  isPinned: integer("is_pinned").default(0),
  unlockAt: timestamp("unlock_at"),
  mood: varchar("mood", { length: 20 }),
  isBlurred: integer("is_blurred").default(0),
  pollOptions: jsonb("poll_options"),
}, (table) => ({
  roomIdIdx: index("messages_room_id_idx").on(table.roomId),
  createdAtIdx: index("messages_created_at_idx").on(table.createdAt),
  roomCreatedIdx: index("messages_room_created_idx").on(table.roomId, table.createdAt),
  roomUpdatedIdx: index("messages_room_updated_idx").on(table.roomId, table.updatedAt),
  roomClientIdx: uniqueIndex("messages_room_client_idx").on(table.roomId, table.clientId),
}));

export const files = pgTable("files", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id").references(() => rooms.id, { onDelete: "cascade" }).notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  messageId: uuid("message_id"),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  size: integer("size").notNull(),
  mime: varchar("mime", { length: 255 }).notNull(),
  kind: varchar("kind", { length: 20 }).notNull(),
  status: varchar("status", { length: 20 }).default("pending").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (table) => ({
  roomIdx: index("files_room_idx").on(table.roomId),
  statusCreatedIdx: index("files_status_created_idx").on(table.status, table.createdAt),
  userIdx: index("files_user_idx").on(table.userId),
}));

export const shareFiles = pgTable("share_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  size: integer("size").notNull(),
  mime: varchar("mime", { length: 255 }).notNull(),
  kind: varchar("kind", { length: 20 }).notNull(),
  status: varchar("status", { length: 20 }).default("pending").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (table) => ({
  statusCreatedIdx: index("share_files_status_created_idx").on(table.status, table.createdAt),
}));

export type Room = typeof rooms.$inferSelect;
export type NewRoom = typeof rooms.$inferInsert;
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
export type FileRecord = typeof files.$inferSelect;
export type NewFileRecord = typeof files.$inferInsert;
export type ShareFileRecord = typeof shareFiles.$inferSelect;
export type NewShareFileRecord = typeof shareFiles.$inferInsert;
