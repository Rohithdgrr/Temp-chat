export interface ReactionBucket {
  count: number;
  users: string[];
}

export type ReactionMap = Record<string, ReactionBucket>;

export function toggleReaction(
  current: ReactionMap | null | undefined,
  emoji: string,
  userId: string
): ReactionMap {
  const next: ReactionMap = {};
  for (const [key, value] of Object.entries(current ?? {})) {
    const users = Array.isArray(value?.users)
      ? Array.from(new Set(value.users.filter((id) => typeof id === "string")))
      : [];
    if (users.length > 0) next[key] = { count: users.length, users };
  }

  const bucket = next[emoji];
  if (bucket && bucket.users.includes(userId)) {
    bucket.users = bucket.users.filter((id) => id !== userId);
    bucket.count = bucket.users.length;
    if (bucket.count <= 0) delete next[emoji];
    return next;
  }

  if (bucket) {
    if (!bucket.users.includes(userId)) bucket.users.push(userId);
    bucket.count = bucket.users.length;
  } else {
    next[emoji] = { count: 1, users: [userId] };
  }
  return next;
}
