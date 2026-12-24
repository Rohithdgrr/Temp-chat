import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { shareFiles } from "@/lib/db/schema";
import { requireDb } from "@/lib/api/room-auth";
import { handleApiError, noStoreJson } from "@/lib/api/http";
import { ApiError } from "@/lib/api/errors";
import { uuidSchema } from "@/lib/validation";
import { headUploadedObject } from "@/lib/r2/presign";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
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
    if (!file) throw new ApiError(404, "FILE_NOT_FOUND", "File not found");
    if (new Date(file.expiresAt).getTime() <= Date.now()) {
      throw new ApiError(410, "FILE_EXPIRED", "This share link has expired");
    }

    if (file.status === "pending") {
      const head = await headUploadedObject(file.key);
      if (head.size !== file.size) {
        throw new ApiError(
          422,
          "UPLOAD_SIZE_MISMATCH",
          "Uploaded file size does not match. Please upload again."
        );
      }
      await database
        .update(shareFiles)
        .set({ status: "ready", completedAt: new Date() })
        .where(eq(shareFiles.id, file.id));
    }

    return noStoreJson({
      id: file.id,
      name: file.name,
      size: file.size,
      mime: file.mime,
      kind: file.kind,
      downloadUrl: `/s/${file.id}`,
      previewUrl: `/api/share/files/${file.id}?disposition=inline`,
      expiresAt: new Date(file.expiresAt).toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
