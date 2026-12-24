import { NextRequest } from "next/server";
import { and, eq, inArray, lt, lte, ne, or } from "drizzle-orm";
import { files, rooms, shareFiles } from "@/lib/db/schema";
import { requireDb } from "@/lib/api/room-auth";
import { handleApiError, noStoreJson } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import { deleteObjects } from "@/lib/r2/presign";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret) {
      throw new ApiError(503, "CRON_NOT_CONFIGURED", "Cleanup cron is not configured");
    }
    const authorization = request.headers.get("authorization");
    if (authorization !== `Bearer ${secret}`) {
      throw new ApiError(401, "UNAUTHORIZED", "Unauthorized");
    }

    const database = requireDb();
    const now = new Date();
    const twoHoursAgo = new Date(now.getTime() - 2 * 3600_000);

    const ended = await database
      .update(rooms)
      .set({ status: "ended" })
      .where(and(lte(rooms.expiresAt, now), ne(rooms.status, "ended")))
      .returning({ id: rooms.id });
    const expiredRoomIds = ended.map((room) => room.id);

    const expiredFiles = await database
      .select()
      .from(files)
      .where(
        expiredRoomIds.length > 0
          ? or(
              inArray(files.roomId, expiredRoomIds),
              and(eq(files.status, "pending"), lt(files.createdAt, twoHoursAgo))
            )
          : and(eq(files.status, "pending"), lt(files.createdAt, twoHoursAgo))
      );

    const expiredShares = await database
      .select()
      .from(shareFiles)
      .where(
        or(
          lte(shareFiles.expiresAt, now),
          and(eq(shareFiles.status, "pending"), lt(shareFiles.createdAt, twoHoursAgo))
        )
      );

    const keys = [...expiredFiles.map((f) => f.key), ...expiredShares.map((f) => f.key)];
    const deletedObjects = keys.length > 0 ? await deleteObjects(keys) : 0;

    if (expiredFiles.length > 0) {
      await database.delete(files).where(
        inArray(
          files.id,
          expiredFiles.map((f) => f.id)
        )
      );
    }
    if (expiredShares.length > 0) {
      await database.delete(shareFiles).where(
        inArray(
          shareFiles.id,
          expiredShares.map((f) => f.id)
        )
      );
    }

    return noStoreJson({
      endedRooms: ended.length,
      deletedObjects,
      deletedRows: expiredFiles.length + expiredShares.length,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
