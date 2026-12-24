import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, apiFetch, jsonBody } from "@/lib/client/api";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("apiFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("parses JSON responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ ok: true }))
    );
    await expect(apiFetch<{ ok: boolean }>("/api/test")).resolves.toEqual({
      ok: true,
    });
  });

  it("throws typed client errors with server code/message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { error: "Room is full", code: "ROOM_FULL", details: { max: 2 } },
          403
        )
      )
    );

    await expect(apiFetch("/api/test")).rejects.toMatchObject({
      name: "ApiClientError",
      status: 403,
      code: "ROOM_FULL",
      message: "Room is full",
      details: { max: 2 },
    });
  });

  it("falls back to generic message for non-JSON errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("upstream down", { status: 502 }))
    );

    await expect(apiFetch("/api/test")).rejects.toMatchObject({
      status: 502,
      code: "REQUEST_FAILED",
      message: "Request failed (502)",
    });
  });

  it("wraps network failures", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));

    const error = await apiFetch("/api/test").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });

  it("serializes JSON bodies", () => {
    expect(jsonBody({ code: "ABC123" })).toEqual({
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "ABC123" }),
    });
  });
});
