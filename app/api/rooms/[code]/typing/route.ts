import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { users } from "@/lib/db/schema";
import { requireDb, requireActiveMember, requireActiveRoom } from "@/lib/api/room-auth";
import { handleApiError, parseJson } from "@/lib/api/http";
import { typingSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const database = requireDb();
    const { code } = await params;
    const room = await requireActiveRoom(code);
    const { userId } = await parseJson(request, typingSchema);
    const member = await requireActiveMember(room.id, userId);
    await database
      .update(users)
      .set({ lastTypingAt: new Date() })
      .where(eq(users.id, member.id));
    return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleApiError(error);
  }
}
