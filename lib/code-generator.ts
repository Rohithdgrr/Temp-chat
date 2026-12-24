const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{6}$/;

export function generateCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += CHARS.charAt(Math.floor(Math.random() * CHARS.length));
  }
  return code;
}

/** Uppercases, strips separators/forbidden characters, and takes up to six allowed characters. */
export function normalizeCode(input: string): string {
  return String(input ?? "")
    .toUpperCase()
    .replace(/[^ABCDEFGHJKLMNPQRSTUVWXYZ2-9]/g, "")
    .slice(0, 6);
}

export function isValidCode(code: string): boolean {
  const cleaned = String(code ?? "")
    .toUpperCase()
    .replace(/[\s-]/g, "");
  return CODE_PATTERN.test(cleaned);
}

export function formatCode(code: string): string {
  const normalized = normalizeCode(code);
  if (normalized.length !== 6) return String(code ?? "").toUpperCase();
  return `${normalized.slice(0, 3)}-${normalized.slice(3)}`;
}
