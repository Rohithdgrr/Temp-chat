import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { shareFiles } from "@/lib/db/schema";
import { requireDb } from "@/lib/api/room-auth";
import { handleApiError } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import { uuidSchema } from "@/lib/validation";
import { isInlineSafeMime } from "@/lib/files/classify";
import { createDownloadUrl, deleteObjects } from "@/lib/r2/presign";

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
    const file = await database.query.shareFiles.findFirst({
      where: eq(shareFiles.id, id),
    });
    if (!file || file.status === "pending") {
      throw new ApiError(404, "FILE_NOT_FOUND", "File not found");
    }
    if (new Date(file.expiresAt).getTime() <= Date.now()) {
      throw new ApiError(410, "FILE_EXPIRED", "This share link has expired");
    }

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

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const database = requireDb();
    const { id } = await params;
    if (!uuidSchema.safeParse(id).success) {
      throw new ApiError(404, "FILE_NOT_FOUND", "File not found");
    }
    const [deleted] = await database
      .delete(shareFiles)
      .where(eq(shareFiles.id, id))
      .returning({ id: shareFiles.id, key: shareFiles.key });
    if (!deleted) {
      throw new ApiError(404, "FILE_NOT_FOUND", "File not found");
    }
    await deleteObjects([deleted.key]).catch(() => undefined);
    return NextResponse.json({ deleted: true, id: deleted.id });
  } catch (error) {
    return handleApiError(error);
  }
}
