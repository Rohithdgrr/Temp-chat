const MAX_FILE_NAME_LENGTH = 180;

export function sanitizeFileName(name: string): string {
  const base = String(name ?? "").replace(/\\/g, "/").split("/").pop() || "";
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned || /^\.+$/.test(cleaned)) return "file";

  if (cleaned.length <= MAX_FILE_NAME_LENGTH) return cleaned;

  const dot = cleaned.lastIndexOf(".");
  if (dot > 0 && dot < cleaned.length - 1) {
    const ext = cleaned.slice(dot);
    if (ext.length < MAX_FILE_NAME_LENGTH) {
      const stem = cleaned.slice(0, dot).slice(0, MAX_FILE_NAME_LENGTH - ext.length).trimEnd();
      return (stem || "file") + ext;
    }
  }
  return cleaned.slice(0, MAX_FILE_NAME_LENGTH).trimEnd() || "file";
}

function encodeRFC5987(value: string): string {
  return encodeURIComponent(value).replace(/['()*]/g, (char) =>
    "%" + char.charCodeAt(0).toString(16).toUpperCase()
  );
}

export function contentDisposition(
  name: string,
  disposition: "inline" | "attachment"
): string {
  const safe = sanitizeFileName(name);
  const asciiFallback =
    safe.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_") || "download";
  return `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encodeRFC5987(safe)}`;
}
