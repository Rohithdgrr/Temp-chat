import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { rooms, messages } from "@/lib/db/schema";
import { normalizeCode, isValidCode } from "@/lib/code-generator";
import { hydrateMessages } from "@/lib/rooms/bootstrap";
import type { MessageDTO } from "@/types/message";

export const dynamic = "force-dynamic";

function formatMessageLine(msg: MessageDTO): string {
  const time = new Date(msg.createdAt).toLocaleString();
  const parts = [`[${time}] ${msg.senderName}: ${msg.content}`];
  if (msg.attachment) {
    parts.push(
      `[attachment: ${msg.attachment.name} (${msg.attachment.kind}, ${msg.attachment.size} bytes)]`
    );
  }
  return parts.join(" ");
}

async function buildExport(rawCode: string, format: string) {
  if (!db) {
    return NextResponse.json(
      { error: "Database not configured", code: "DATABASE_NOT_CONFIGURED" },
      { status: 500 }
    );
  }
  const code = normalizeCode(rawCode);
  if (!isValidCode(code)) {
    return NextResponse.json({ error: "Room not found", code: "ROOM_NOT_FOUND" }, { status: 404 });
  }
  const room = await db.query.rooms.findFirst({ where: eq(rooms.code, code) });
  if (!room) {
    return NextResponse.json({ error: "Room not found", code: "ROOM_NOT_FOUND" }, { status: 404 });
  }

  const rows = await db.query.messages.findMany({
    where: and(eq(messages.roomId, room.id), isNull(messages.deletedAt)),
    orderBy: [asc(messages.createdAt), asc(messages.id)],
  });
  const hydrated = await hydrateMessages(db, rows);

  if (format === "txt") {
    const lines = [
      "TempChat Export",
      `Room: ${code}`,
      `Exported: ${new Date().toISOString()}`,
      `Messages: ${hydrated.length}`,
      "=".repeat(50),
      "",
      ...hydrated.map(formatMessageLine),
    ];
    return new Response(lines.join("\n"), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="tempchat-${code}.txt"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return NextResponse.json(
    {
      room: {
        code: room.code,
        status: room.status,
        createdAt: room.createdAt,
        expiresAt: room.expiresAt,
      },
      exportedAt: new Date().toISOString(),
      messageCount: hydrated.length,
      messages: hydrated,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;
    const format = request.nextUrl.searchParams.get("format") === "txt" ? "txt" : "json";
    return await buildExport(code, format);
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json({ error: "Failed to export chat" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;
    let format = "json";
    try {
      const body = (await request.json()) as { format?: string };
      if (body?.format === "txt") format = "txt";
    } catch {
      // default to json
    }
    return await buildExport(code, format);
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json({ error: "Failed to export chat" }, { status: 500 });
  }
}
