const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface RoomIdentity {
  userId: string;
  nickname: string;
  expiresAt: string;
}

export function identityKey(code: string): string {
  return `tempchat:identity:${String(code).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)}`;
}

export function getRoomIdentity(code: string): RoomIdentity | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(identityKey(code));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RoomIdentity>;
    if (
      typeof parsed.userId !== "string" ||
      !UUID_REGEX.test(parsed.userId) ||
      typeof parsed.nickname !== "string" ||
      typeof parsed.expiresAt !== "string"
    ) {
      return null;
    }
    return {
      userId: parsed.userId,
      nickname: parsed.nickname,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

export function saveRoomIdentity(code: string, identity: RoomIdentity): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(identityKey(code), JSON.stringify(identity));
  } catch {
    // storage might be unavailable (private mode/quota) - session still works in memory
  }
}

export function clearRoomIdentity(code: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(identityKey(code));
  } catch {
    // ignore
  }
}
