import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { rooms, users, type Room, type User } from "@/lib/db/schema";
import { ApiError } from "@/lib/api/errors";
import { isValidCode, normalizeCode } from "@/lib/code-generator";
import { uuidSchema } from "@/lib/validation";

type Database = NonNullable<typeof db>;

export function requireDb(): Database {
  if (!db) throw new ApiError(500, "DATABASE_NOT_CONFIGURED", "Database not configured");
  return db;
}

export function isRoomExpired(room: Pick<Room, "expiresAt" | "status">, now = new Date()): boolean {
  return room.status === "ended" || new Date(room.expiresAt).getTime() <= now.getTime();
}

export async function requireActiveRoom(code: string): Promise<Room> {
  const database = requireDb();
  const normalized = normalizeCode(code);
  if (!isValidCode(normalized)) {
    throw new ApiError(404, "ROOM_NOT_FOUND", "Room not found");
  }
  const room = await database.query.rooms.findFirst({
    where: eq(rooms.code, normalized),
  });
  if (!room) throw new ApiError(404, "ROOM_NOT_FOUND", "Room not found");
  if (isRoomExpired(room)) throw new ApiError(410, "ROOM_EXPIRED", "Room has expired");
  return room;
}

export async function requireActiveMember(roomId: string, userId: string): Promise<User> {
  const database = requireDb();
  if (!uuidSchema.safeParse(userId).success) {
    throw new ApiError(403, "NOT_A_MEMBER", "You are not a member of this room");
  }
  const user = await database.query.users.findFirst({
    where: and(eq(users.id, userId), eq(users.roomId, roomId), isNull(users.leftAt)),
  });
  if (!user) throw new ApiError(403, "NOT_A_MEMBER", "You are not a member of this room");
  return user;
}

export async function requireRoomUserAnyState(roomId: string, userId: string): Promise<User | null> {
  const database = requireDb();
  if (!uuidSchema.safeParse(userId).success) return null;
  return (
    (await database.query.users.findFirst({
      where: and(eq(users.id, userId), eq(users.roomId, roomId)),
    })) ?? null
  );
}
