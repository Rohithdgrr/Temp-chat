import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/room-auth", () => ({
  requireDb: vi.fn(),
}));

vi.mock("@/lib/code-generator", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/code-generator")>();
  return { ...actual, generateCode: vi.fn() };
});

import { requireDb } from "@/lib/api/room-auth";
import { generateCode } from "@/lib/code-generator";
import { POST as createRoom } from "@/app/api/rooms/create/route";
import { POST as joinRoom } from "@/app/api/rooms/join/route";

const requireDbMock = vi.mocked(requireDb);
const generateCodeMock = vi.mocked(generateCode);

const ROOM_ROW = {
  code: "ABC234",
  expires_at: "2026-12-25T00:00:00.000Z",
  max_users: 4,
  user_id: "123e4567-e89b-12d3-a456-426614174000",
  nickname: "Alice",
};

function createRequest(body: unknown) {
  return new Request("http://localhost/api/rooms/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function joinRequest(body: unknown) {
  return new Request("http://localhost/api/rooms/join", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/rooms/create", () => {
  beforeEach(() => {
    requireDbMock.mockReset();
    generateCodeMock.mockReset();
  });

  it("retries code collisions and returns the created room/user in one call", async () => {
    const execute = vi
      .fn()
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [ROOM_ROW] });
    requireDbMock.mockReturnValue({ execute } as never);
    generateCodeMock
      .mockReturnValueOnce("AAAAAA")
      .mockReturnValueOnce("ABC234");

    const response = await createRoom(
      createRequest({ nickname: "Alice", expiryMinutes: 60, maxUsers: 4 })
    );

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({
      code: "ABC234",
      userId: ROOM_ROW.user_id,
      nickname: "Alice",
      expiresAt: "2026-12-25T00:00:00.000Z",
      maxUsers: 4,
    });
    expect(execute).toHaveBeenCalledTimes(2);
    expect(generateCodeMock).toHaveBeenCalledTimes(2);
  });

  it("fails with CODE_GENERATION_FAILED after five collisions", async () => {
    const execute = vi.fn().mockResolvedValue({ rows: [] });
    requireDbMock.mockReturnValue({ execute } as never);
    generateCodeMock.mockReturnValue("AAAAAA");

    const response = await createRoom(
      createRequest({ expiryMinutes: 1440, maxUsers: 31 })
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      code: "CODE_GENERATION_FAILED",
    });
    expect(execute).toHaveBeenCalledTimes(5);
    expect(generateCodeMock).toHaveBeenCalledTimes(5);
  });

  it("validates input before querying", async () => {
    requireDbMock.mockReturnValue({ execute: vi.fn() } as never);
    const response = await createRoom(
      createRequest({ expiryMinutes: 5, maxUsers: 99 })
    );
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ code: "INVALID_INPUT" });
  });

  it("returns 500 when the database is not configured", async () => {
    const { ApiError } = await import("@/lib/api/errors");
    requireDbMock.mockImplementation(() => {
      throw new ApiError(500, "DATABASE_NOT_CONFIGURED", "Database not configured");
    });
    const response = await createRoom(createRequest({}));
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      code: "DATABASE_NOT_CONFIGURED",
    });
  });
});

describe("POST /api/rooms/join", () => {
  let execute: ReturnType<typeof vi.fn>;
  let findRoom: ReturnType<typeof vi.fn>;
  let findUsers: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    execute = vi.fn();
    findRoom = vi.fn();
    findUsers = vi.fn();
    requireDbMock.mockReturnValue({
      execute,
      query: {
        rooms: { findFirst: findRoom },
        users: { findMany: findUsers },
      },
    } as never);
  });

  it("joins in one query and returns identity", async () => {
    execute.mockResolvedValue({ rows: [ROOM_ROW] });

    const response = await joinRoom(
      joinRequest({ code: "abc234", nickname: "Alice" })
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      code: "ABC234",
      userId: ROOM_ROW.user_id,
      nickname: "Alice",
      expiresAt: "2026-12-25T00:00:00.000Z",
      maxUsers: 4,
    });
  });

  it("returns 404 when the room does not exist", async () => {
    execute.mockResolvedValue({ rows: [] });
    findRoom.mockResolvedValue(null);

    const response = await joinRoom(joinRequest({ code: "ABC234" }));
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({ code: "ROOM_NOT_FOUND" });
  });

  it("returns 410 when the room is expired or ended", async () => {
    execute.mockResolvedValue({ rows: [] });
    findRoom.mockResolvedValue({
      id: "r1",
      code: "ABC234",
      status: "active",
      expiresAt: "2000-01-01T00:00:00.000Z",
      maxUsers: 4,
    });

    const response = await joinRoom(joinRequest({ code: "ABC234" }));
    expect(response.status).toBe(410);
    await expect(response.json()).resolves.toMatchObject({ code: "ROOM_EXPIRED" });

    findRoom.mockResolvedValue({
      id: "r1",
      code: "ABC234",
      status: "ended",
      expiresAt: "2999-01-01T00:00:00.000Z",
      maxUsers: 4,
    });
    const ended = await joinRoom(joinRequest({ code: "ABC234" }));
    expect(ended.status).toBe(410);
  });

  it("returns 403 when the room is full", async () => {
    execute.mockResolvedValue({ rows: [] });
    findRoom.mockResolvedValue({
      id: "r1",
      code: "ABC234",
      status: "active",
      expiresAt: "2999-01-01T00:00:00.000Z",
      maxUsers: 2,
    });
    findUsers.mockResolvedValue([{ id: "u1" }, { id: "u2" }]);

    const response = await joinRoom(joinRequest({ code: "ABC234" }));
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({ code: "ROOM_FULL" });
  });

  it("rejects invalid codes and bodies", async () => {
    const invalidCode = await joinRoom(joinRequest({ code: "!!" }));
    expect(invalidCode.status).toBe(400);

    const invalidJson = await joinRoom(
      new Request("http://localhost/api/rooms/join", {
        method: "POST",
        body: "not json",
      })
    );
    expect(invalidJson.status).toBe(400);
    await expect(invalidJson.json()).resolves.toMatchObject({ code: "INVALID_JSON" });
    expect(execute).not.toHaveBeenCalled();
  });
});
