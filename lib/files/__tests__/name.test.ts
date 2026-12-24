import { describe, expect, it } from "vitest";
import { contentDisposition, sanitizeFileName } from "@/lib/files/name";

describe("sanitizeFileName", () => {
  it("strips directory traversal and control characters", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName("C:\\Users\\me\\report\r\n.pdf")).toBe("report.pdf");
  });

  it("preserves unicode, collapses whitespace and falls back to file", () => {
    expect(sanitizeFileName("  holiday   photo  🏖️.jpg ")).toBe("holiday photo 🏖️.jpg");
    expect(sanitizeFileName("")).toBe("file");
    expect(sanitizeFileName("...")).toBe("file");
  });

  it("truncates long names while preserving extension", () => {
    const long = "a".repeat(300) + ".mp3";
    const result = sanitizeFileName(long);
    expect(result.length).toBeLessThanOrEqual(180);
    expect(result.endsWith(".mp3")).toBe(true);
  });
});

describe("contentDisposition", () => {
  it("builds attachment header with RFC 5987 filename", () => {
    expect(contentDisposition("my report (final).pdf", "attachment")).toBe(
      `attachment; filename="my report (final).pdf"; filename*=UTF-8''my%20report%20%28final%29.pdf`
    );
  });

  it("removes header-breaking characters and supports unicode", () => {
    const header = contentDisposition('evil"\r\nX-Test: 1 résumé.txt', "inline");
    expect(header).toContain("inline;");
    expect(header).not.toMatch(/[\r\n]/);
    expect(header).toContain("filename*=UTF-8''");
    expect(header).toContain("r%C3%A9sum%C3%A9.txt");
  });
});
