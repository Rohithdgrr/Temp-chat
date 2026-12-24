import { describe, expect, it } from "vitest";
import {
  createFileSchema,
  createMessageSchema,
  joinRoomSchema,
  reactSchema,
} from "@/lib/validation";

describe("validation schemas", () => {
  it("normalizes join code and defaults nickname", () => {
    expect(joinRoomSchema.parse({ code: "ab-c234" })).toEqual({ code: "ABC234", nickname: "Guest" });
  });

  it("trims nicknames and allows unicode names", () => {
    expect(joinRoomSchema.parse({ code: "ABC234", nickname: "  Róhit  " }).nickname).toBe("Róhit");
    expect(joinRoomSchema.safeParse({ code: "ABC234", nickname: "   " }).success).toBe(false);
  });

  it("strictly rejects unknown metadata on message creation", () => {
    const base = {
      userId: "00000000-0000-0000-0000-000000000001",
      clientId: "00000000-0000-0000-0000-000000000002",
      type: "text",
      content: "hello",
    };
    expect(createMessageSchema.safeParse(base).success).toBe(true);
    expect(createMessageSchema.safeParse({ ...base, metadata: { url: "http://evil" } }).success).toBe(false);
    expect(createMessageSchema.safeParse({ ...base, userId: "abc" }).success).toBe(false);
  });

  it("validates file sizes and durations", () => {
    expect(createFileSchema.safeParse({ name: "a.bin", mime: "application/octet-stream", size: 1 }).success).toBe(true);
    expect(createFileSchema.safeParse({ name: "a.bin", mime: "", size: 0 }).success).toBe(false);
    expect(createFileSchema.safeParse({ name: "a.bin", mime: "x", size: 200 * 1024 * 1024 + 1 }).success).toBe(false);
    expect(createFileSchema.safeParse({ name: "v.m4a", mime: "audio/mp4", size: 10, durationMs: 5000 }).success).toBe(true);
  });

  it("limits reaction emoji length", () => {
    expect(reactSchema.safeParse({ emoji: "👍", userId: "00000000-0000-0000-0000-000000000001" }).success).toBe(true);
    expect(reactSchema.safeParse({ emoji: "x".repeat(17), userId: "00000000-0000-0000-0000-000000000001" }).success).toBe(false);
  });
});
