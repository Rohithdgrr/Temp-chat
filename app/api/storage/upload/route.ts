import { NextRequest } from "next/server";
import { handleApiError } from "@/lib/api/http";
import { writeLocalUpload } from "@/lib/storage/local";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function PUT(request: NextRequest) {
  try {
    const search = request.nextUrl.searchParams;
    await writeLocalUpload({
      key: search.get("key"),
      mime: search.get("mime"),
      expires: search.get("expires"),
      token: search.get("token"),
      body: request.body,
    });
    return new Response(null, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
