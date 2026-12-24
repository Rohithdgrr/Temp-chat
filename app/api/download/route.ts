import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const ALLOWED_HOSTS = ["catbox.moe", "catbox.to"];

function isAllowedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return ALLOWED_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const fileUrl = searchParams.get("url");

    if (!fileUrl) {
      return NextResponse.json({ error: "URL is required", code: "INVALID_INPUT" }, { status: 400 });
    }

    let urlObj: URL;
    try {
      urlObj = new URL(fileUrl);
    } catch {
      return NextResponse.json({ error: "Invalid URL", code: "INVALID_INPUT" }, { status: 400 });
    }

    if (urlObj.protocol !== "https:" || !isAllowedHost(urlObj.hostname)) {
      return NextResponse.json({ error: "URL not allowed", code: "URL_NOT_ALLOWED" }, { status: 403 });
    }

    const response = NextResponse.redirect(urlObj.toString(), 302);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    console.error("Download redirect error:", error);
    return NextResponse.json({ error: "Failed to process download" }, { status: 500 });
  }
}
