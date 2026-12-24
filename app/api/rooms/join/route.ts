import { and, eq, isNull } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { rooms, users } from "@/lib/db/schema";
import { requireDb } from "@/lib/api/room-auth";
import { handleApiError, noStoreJson, parseJson } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import { joinRoomSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

interface JoinRow {
  user_id: string;
  nickname: string;
  code: string;
  expires_at: string | Date;
  max_users: number;
}

export async function POST(request: Request) {
  try {
    const database = requireDb();
    const { code, nickname } = await parseJson(request, joinRoomSchema);

    const result = await database.execute(sql`
      WITH target AS (
        SELECT id, code, expires_at, max_users
        FROM rooms
        WHERE code = ${code} AND expires_at > now() AND status <> 'ended'
        FOR UPDATE
      ), joined AS (
        INSERT INTO users (room_id, nickname, last_seen_at)
        SELECT t.id, ${nickname}, now()
        FROM target t
        WHERE (
          SELECT count(*) FROM users u
          WHERE u.room_id = t.id AND u.left_at IS NULL
        ) < t.max_users
        RETURNING id, room_id, nickname
      )
      SELECT j.id AS user_id, j.nickname, t.code, to_char(t.expires_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS expires_at, t.max_users
      FROM joined j JOIN target t ON t.id = j.room_id
    `);
    const rows = ((result as unknown as { rows?: JoinRow[] }).rows ?? []) as JoinRow[];
    const row = rows[0];

    if (!row) {
      const room = await database.query.rooms.findFirst({ where: eq(rooms.code, code) });
      if (!room) throw new ApiError(404, "ROOM_NOT_FOUND", "Room not found");
      if (room.status === "ended" || new Date(room.expiresAt).getTime() <= Date.now()) {
        throw new ApiError(410, "ROOM_EXPIRED", "Room has expired");
      }
      const activeUsers = await database.query.users.findMany({
        where: and(eq(users.roomId, room.id), isNull(users.leftAt)),
      });
      if (activeUsers.length >= room.maxUsers) {
        throw new ApiError(403, "ROOM_FULL", "Room is full");
      }
      throw new ApiError(500, "JOIN_FAILED", "Could not join room. Please try again.");
    }

    return noStoreJson({
      code: row.code,
      userId: row.user_id,
      nickname: row.nickname,
      expiresAt: new Date(row.expires_at).toISOString(),
      maxUsers: Number(row.max_users),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
