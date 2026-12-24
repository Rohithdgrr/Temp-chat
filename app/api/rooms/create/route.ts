import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { generateCode } from "@/lib/code-generator";
import { requireDb } from "@/lib/api/room-auth";
import { handleApiError, noStoreJson, parseJson } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import { createRoomSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

interface CreateRow {
  code: string;
  expires_at: string | Date;
  max_users: number;
  user_id: string;
  nickname: string;
}

export async function POST(request: Request) {
  try {
    const database = requireDb();
    const { nickname, expiryMinutes, maxUsers } = await parseJson(request, createRoomSchema);

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateCode();
      const result = await database.execute(sql`
        WITH new_room AS (
          INSERT INTO rooms (code, status, max_users, expires_at)
          VALUES (${code}, 'waiting', ${maxUsers}, now() + (${expiryMinutes} * interval '1 minute'))
          ON CONFLICT (code) DO NOTHING
          RETURNING id, code, expires_at, max_users
        ), new_user AS (
          INSERT INTO users (room_id, nickname, last_seen_at)
          SELECT id, ${nickname}, now() FROM new_room
          RETURNING id, nickname
        )
        SELECT r.code, to_char(r.expires_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS expires_at, r.max_users, u.id AS user_id, u.nickname
        FROM new_room r CROSS JOIN new_user u
      `);
      const rows = ((result as unknown as { rows?: CreateRow[] }).rows ?? []) as CreateRow[];
      const row = rows[0];
      if (!row) continue;

      return noStoreJson(
        {
          code: row.code,
          userId: row.user_id,
          nickname: row.nickname,
          expiresAt: new Date(row.expires_at).toISOString(),
          maxUsers: Number(row.max_users),
        },
        { status: 201 }
      );
    }

    throw new ApiError(500, "CODE_GENERATION_FAILED", "Could not create a room. Please try again.");
  } catch (error) {
    return handleApiError(error);
  }
}
