import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/room-auth", () => ({
  requireDb: vi.fn(),
}));

vi.mock("@/lib/r2/presign", () => ({
  deleteObjects: vi.fn(),
}));

import { requireDb } from "@/lib/api/room-auth";
import { GET as cronCleanup } from "@/app/api/cron/cleanup/route";

const requireDbMock = vi.mocked(requireDb);

describe("GET /api/cron/cleanup", () => {
  const originalSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    requireDbMock.mockReset();
    delete process.env.CRON_SECRET;
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalSecret;
  });

  it("returns 503 when CRON_SECRET is not configured", async () => {
    const response = await cronCleanup(
      new NextRequest("http://localhost/api/cron/cleanup")
    );
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      code: "CRON_NOT_CONFIGURED",
    });
    expect(requireDbMock).not.toHaveBeenCalled();
  });

  it("returns 401 without the matching Bearer token", async () => {
    process.env.CRON_SECRET = "top-secret";

    const missing = await cronCleanup(
      new NextRequest("http://localhost/api/cron/cleanup")
    );
    expect(missing.status).toBe(401);

    const wrong = await cronCleanup(
      new NextRequest("http://localhost/api/cron/cleanup", {
        headers: { authorization: "Bearer nope" },
      })
    );
    expect(wrong.status).toBe(401);
    expect(requireDbMock).not.toHaveBeenCalled();
  });

  it("returns 500 when the database is unavailable after auth passes", async () => {
    process.env.CRON_SECRET = "top-secret";
    const { ApiError } = await import("@/lib/api/errors");
    requireDbMock.mockImplementation(() => {
      throw new ApiError(500, "DATABASE_NOT_CONFIGURED", "Database not configured");
    });

    const response = await cronCleanup(
      new NextRequest("http://localhost/api/cron/cleanup", {
        headers: { authorization: "Bearer top-secret" },
      })
    );
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      code: "DATABASE_NOT_CONFIGURED",
    });
  });
});
