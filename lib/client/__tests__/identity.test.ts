// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearRoomIdentity,
  getRoomIdentity,
  identityKey,
  saveRoomIdentity,
} from "@/lib/client/identity";

const USER_ID = "123e4567-e89b-12d3-a456-426614174000";

describe("room identity storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("normalizes keys per room code", () => {
    expect(identityKey("ab-c12 3")).toBe("tempchat:identity:ABC123");
    expect(identityKey("abcdef")).toBe("tempchat:identity:ABCDEF");
  });

  it("saves and reads identity per room", () => {
    saveRoomIdentity("abc123", {
      userId: USER_ID,
      nickname: "Alice",
      expiresAt: "2026-12-25T00:00:00.000Z",
    });

    expect(getRoomIdentity("ABC123")).toEqual({
      userId: USER_ID,
      nickname: "Alice",
      expiresAt: "2026-12-25T00:00:00.000Z",
    });
    expect(getRoomIdentity("ZZZZZZ")).toBeNull();
  });

  it("rejects malformed stored values", () => {
    window.localStorage.setItem(identityKey("ABC123"), "{not-json");
    expect(getRoomIdentity("ABC123")).toBeNull();

    window.localStorage.setItem(
      identityKey("ABC123"),
      JSON.stringify({ userId: "not-a-uuid", nickname: "A", expiresAt: "x" })
    );
    expect(getRoomIdentity("ABC123")).toBeNull();

    window.localStorage.setItem(
      identityKey("ABC123"),
      JSON.stringify({ userId: USER_ID, nickname: 42, expiresAt: "x" })
    );
    expect(getRoomIdentity("ABC123")).toBeNull();
  });

  it("clears only the requested room", () => {
    const identity = { userId: USER_ID, nickname: "A", expiresAt: "x" };
    saveRoomIdentity("ABC123", identity);
    saveRoomIdentity("DEF456", identity);

    clearRoomIdentity("abc123");
    expect(getRoomIdentity("ABC123")).toBeNull();
    expect(getRoomIdentity("DEF456")).not.toBeNull();
  });
});
