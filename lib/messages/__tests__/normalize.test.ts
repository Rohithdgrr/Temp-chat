import { describe, expect, it } from "vitest";
import { normalizeAttachment } from "@/lib/messages/normalize";

describe("normalizeAttachment", () => {
  it("returns canonical attachments unchanged", () => {
    const attachment = {
      fileId: "00000000-0000-0000-0000-000000000001",
      name: "song.m4a",
      size: 1234,
      mime: "audio/mp4",
      kind: "audio",
    };
    expect(normalizeAttachment({ attachment })).toEqual(attachment);
  });

  it("normalizes legacy file metadata with extension fallback", () => {
    expect(
      normalizeAttachment({
        url: "https://files.catbox.moe/abc.m4a",
        name: "voice.m4a",
        size: 99,
        type: "application/octet-stream",
      })
    ).toEqual({
      name: "voice.m4a",
      size: 99,
      mime: "application/octet-stream",
      kind: "audio",
      url: "https://files.catbox.moe/abc.m4a",
    });
  });

  it("normalizes old upload-route metadata shapes", () => {
    expect(
      normalizeAttachment({
        fileUrl: "https://files.catbox.moe/pic.png",
        fileName: "pic.png",
        fileSize: 50,
        fileType: "image/png",
      })
    ).toEqual({
      name: "pic.png",
      size: 50,
      mime: "image/png",
      kind: "image",
      url: "https://files.catbox.moe/pic.png",
    });
  });

  it("rejects missing, malformed, or unsafe URLs", () => {
    expect(normalizeAttachment(null)).toBeNull();
    expect(normalizeAttachment({})).toBeNull();
    expect(normalizeAttachment({ url: "javascript:alert(1)", name: "x" })).toBeNull();
    expect(normalizeAttachment({ attachment: { fileId: "not-a-file" } })).toBeNull();
  });
});
