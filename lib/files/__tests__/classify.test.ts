import { describe, expect, it } from "vitest";
import { classifyMime, getExtension } from "@/lib/files/classify";

describe("classifyMime", () => {
  it("classifies by MIME prefix", () => {
    expect(classifyMime("image/png", "x.bin")).toBe("image");
    expect(classifyMime("video/mp4", "x")).toBe("video");
    expect(classifyMime("audio/mpeg", "x")).toBe("audio");
    expect(classifyMime("application/pdf", "x.pdf")).toBe("file");
  });

  it("falls back to extension for empty or generic MIME audio", () => {
    expect(classifyMime("", "voice.m4a")).toBe("audio");
    expect(classifyMime("application/octet-stream", "song.MP3")).toBe("audio");
    expect(classifyMime("application/octet-stream", "clip.wav")).toBe("audio");
    expect(classifyMime("", "track.ogg")).toBe("audio");
    expect(classifyMime("", "memo.aac")).toBe("audio");
    expect(classifyMime("", "note.opus")).toBe("audio");
  });

  it("classifies image and video by extension fallback", () => {
    expect(classifyMime("", "photo.JPG")).toBe("image");
    expect(classifyMime("application/octet-stream", "movie.mkv")).toBe("video");
  });

  it("returns file for unknown or missing extension", () => {
    expect(classifyMime("", "archive.tar.gz")).toBe("file");
    expect(classifyMime("application/zip", "bundle.zip")).toBe("file");
    expect(classifyMime("", "noext")).toBe("file");
    expect(classifyMime("", "file.")).toBe("file");
  });

  it("extracts lowercase extension safely", () => {
    expect(getExtension("My.Voice.M4A")).toBe("m4a");
    expect(getExtension("noext")).toBe("");
    expect(getExtension(".gitignore")).toBe("");
  });
});
