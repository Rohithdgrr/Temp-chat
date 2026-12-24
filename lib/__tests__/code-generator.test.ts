import { describe, expect, it } from "vitest";
import { formatCode, generateCode, isValidCode, normalizeCode } from "@/lib/code-generator";

describe("code helpers", () => {
  it("normalizes mixed input into six room-code characters", () => {
    expect(normalizeCode("ab-c 234!")).toBe("ABC234");
    expect(normalizeCode("abcd-efg")).toBe("ABCDEF");
  });

  it("rejects codes containing forbidden characters or wrong length", () => {
    expect(isValidCode("abc-234")).toBe(true);
    expect(isValidCode("ABC23")).toBe(false);
    expect(isValidCode("ABC23O")).toBe(false);
    expect(isValidCode("ABC230")).toBe(false);
  });

  it("formats valid codes with a dash", () => {
    expect(formatCode("abc234")).toBe("ABC-234");
  });

  it("generates valid six-character codes", () => {
    for (let i = 0; i < 20; i++) {
      expect(isValidCode(generateCode())).toBe(true);
    }
  });
});
