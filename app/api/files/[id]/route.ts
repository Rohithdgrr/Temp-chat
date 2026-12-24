import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { files, rooms } from "@/lib/db/schema";
import { requireDb, isRoomExpired } from "@/lib/api/room-auth";
import { handleApiError } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import { uuidSchema } from "@/lib/validation";
import { isInlineSafeMime } from "@/lib/files/classify";
import { createDownloadUrl } from "@/lib/r2/presign";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const database = requireDb();
    const { id } = await params;
    if (!uuidSchema.safeParse(id).success) {
      throw new ApiError(404, "FILE_NOT_FOUND", "File not found");
    }

    const file = await database.query.files.findFirst({ where: eq(files.id, id) });
    if (!file || file.status === "pending") {
      throw new ApiError(404, "FILE_NOT_FOUND", "File not found");
    }

    const room = await database.query.rooms.findFirst({ where: eq(rooms.id, file.roomId) });
    if (!room) throw new ApiError(404, "FILE_NOT_FOUND", "File not found");
    if (isRoomExpired(room)) throw new ApiError(410, "ROOM_EXPIRED", "Room has expired");

    const dispositionParam = request.nextUrl.searchParams.get("disposition");
    const disposition =
      dispositionParam === "inline" && isInlineSafeMime(file.mime) ? "inline" : "attachment";

    const url = await createDownloadUrl({
      key: file.key,
      name: file.name,
      disposition: disposition === "inline" ? "inline" : "attachment",
      mime: file.mime,
      baseUrl: request.nextUrl.origin,
    });

    const response = NextResponse.redirect(url, 302);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

void db;
