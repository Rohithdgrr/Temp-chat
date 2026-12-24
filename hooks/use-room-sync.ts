"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiClientError, apiFetch } from "@/lib/client/api";
import {
  SYNC_HIDDEN_INTERVAL_MS,
  SYNC_INTERVAL_MS,
  TYPING_TTL_MS,
} from "@/lib/constants";
import type {
  MessageDTO,
  MessageSyncTombstone,
  PresenceUser,
  RoomSyncResponse,
  SyncMessage,
} from "@/types/message";

export type SyncStatus = "online" | "reconnecting" | "offline";

export interface RoomSync {
  messages: MessageDTO[];
  users: PresenceUser[];
  typingUsers: PresenceUser[];
  room: { status: string; expiresAt: string } | null;
  status: SyncStatus;
  hasMore: boolean;
  isLoadingOlder: boolean;
  applyMessage(dto: MessageDTO): void;
  applyTombstone(id: string, deletedAt: string): void;
  patchMessage(id: string, patch: Partial<MessageDTO>): void;
  loadOlder(): Promise<void>;
  refresh(): void;
}

interface UseRoomSyncArgs {
  roomCode: string;
  userId: string | null;
  initialMessages: MessageDTO[];
  initialCursor: string;
  initialHasMore?: boolean;
  enabled: boolean;
  onExpired: () => void;
  onNotFound: () => void;
  onForbidden?: () => void;
}

const BACKOFF_MS = [1500, 3000, 6000, 10_000];

function isTombstone(message: SyncMessage): message is MessageSyncTombstone {
  return typeof (message as MessageDTO).content !== "string" && "deletedAt" in message;
}

function sortChronological(list: MessageDTO[]): MessageDTO[] {
  return [...list].sort((a, b) => {
    const diff = Date.parse(a.createdAt) - Date.parse(b.createdAt);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

export function useRoomSync(args: UseRoomSyncArgs): RoomSync {
  const {
    roomCode,
    userId,
    initialMessages,
    initialCursor,
    initialHasMore,
    enabled,
    onExpired,
    onNotFound,
    onForbidden,
  } = args;

  const [messages, setMessages] = useState<MessageDTO[]>(() =>
    sortChronological(initialMessages)
  );
  const [users, setUsers] = useState<PresenceUser[]>([]);
  const [room, setRoom] = useState<{ status: string; expiresAt: string } | null>(null);
  const [status, setStatus] = useState<SyncStatus>("online");
  const [hasMore, setHasMore] = useState<boolean>(
    initialHasMore ?? initialMessages.length >= 50
  );
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);

  const messagesRef = useRef<MessageDTO[]>(sortChronological(initialMessages));
  const cursorRef = useRef(initialCursor);
  const hasMoreRef = useRef(hasMore);
  const loadingOlderRef = useRef(false);
  const tombstonesRef = useRef<Map<string, string>>(new Map());
  const pollRef = useRef<() => void>(() => {});

  const onExpiredRef = useRef(onExpired);
  const onNotFoundRef = useRef(onNotFound);
  const onForbiddenRef = useRef(onForbidden);
  onExpiredRef.current = onExpired;
  onNotFoundRef.current = onNotFound;
  onForbiddenRef.current = onForbidden;

  const commit = useCallback((next: MessageDTO[]) => {
    messagesRef.current = next;
    setMessages(next);
  }, []);

  const mergeIncoming = useCallback(
    (prev: MessageDTO[], incoming: SyncMessage[]): MessageDTO[] => {
      const map = new Map(prev.map((message) => [message.id, message]));
      let changed = false;

      for (const item of incoming) {
        if (isTombstone(item) || (item as MessageDTO).deletedAt) {
          const deletedAt = item.deletedAt;
          if (deletedAt) tombstonesRef.current.set(item.id, deletedAt);
          if (map.delete(item.id)) changed = true;
          continue;
        }
        const live = item as MessageDTO;
        const tombstone = tombstonesRef.current.get(live.id);
        if (tombstone && live.updatedAt <= tombstone) continue;
        if (tombstone) tombstonesRef.current.delete(live.id);
        const existing = map.get(live.id);
        if (existing && live.updatedAt < existing.updatedAt) continue;
        if (existing && JSON.stringify(existing) === JSON.stringify(live)) continue;
        map.set(live.id, live);
        changed = true;
      }

      if (!changed) return prev;
      return sortChronological(Array.from(map.values()));
    },
    []
  );

  const mergeIncomingRef = useRef(mergeIncoming);
  mergeIncomingRef.current = mergeIncoming;

  const applyMessage = useCallback(
    (dto: MessageDTO) => {
      setMessages((prev) => {
        const next = mergeIncomingRef.current(prev, [dto]);
        messagesRef.current = next;
        return next;
      });
    },
    []
  );

  const applyTombstone = useCallback((id: string, deletedAt: string) => {
    tombstonesRef.current.set(id, deletedAt);
    setMessages((prev) => {
      if (!prev.some((message) => message.id === id)) return prev;
      const next = prev.filter((message) => message.id !== id);
      messagesRef.current = next;
      return next;
    });
  }, []);

  const patchMessage = useCallback((id: string, patch: Partial<MessageDTO>) => {
    setMessages((prev) => {
      let changed = false;
      const next = prev.map((message) => {
        if (message.id !== id) return message;
        changed = true;
        return { ...message, ...patch };
      });
      if (!changed) return prev;
      messagesRef.current = next;
      return next;
    });
  }, []);

  const refresh = useCallback(() => {
    pollRef.current();
  }, []);

  const loadOlder = useCallback(async () => {
    if (!enabled || !userId || loadingOlderRef.current || !hasMoreRef.current) return;
    const oldest = messagesRef.current[0];
    if (!oldest) return;

    loadingOlderRef.current = true;
    setIsLoadingOlder(true);
    try {
      const response = await apiFetch<{
        messages: MessageDTO[];
        hasMore: boolean;
        nextBefore: string | null;
      }>(
        `/api/rooms/${encodeURIComponent(roomCode)}/messages?before=${encodeURIComponent(
          oldest.createdAt
        )}&limit=50`
      );
      setMessages((prev) => {
        const next = mergeIncomingRef.current(prev, response.messages);
        messagesRef.current = next;
        return next;
      });
      hasMoreRef.current = response.hasMore;
      setHasMore(response.hasMore);
    } catch {
      // Keep existing state; user can retry via the Load earlier button.
    } finally {
      loadingOlderRef.current = false;
      setIsLoadingOlder(false);
    }
  }, [enabled, userId, roomCode]);

  useEffect(() => {
    if (!enabled || !userId) return;

    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;
    let inFlight = false;
    let queued = false;
    let failureCount = 0;

    const clearTimer = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const interval = () =>
      typeof document !== "undefined" && document.visibilityState === "hidden"
        ? SYNC_HIDDEN_INTERVAL_MS
        : SYNC_INTERVAL_MS;

    const schedule = (delay: number) => {
      if (stopped) return;
      clearTimer();
      timer = setTimeout(() => {
        timer = null;
        void poll();
      }, delay);
    };

    const poll = async () => {
      if (stopped) return;
      if (inFlight) {
        queued = true;
        return;
      }
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setStatus("offline");
        return;
      }

      inFlight = true;
      controller = new AbortController();
      const currentController = controller;
      const cursor = cursorRef.current;
      const parsedCursor = Date.parse(cursor);
      const after = Number.isFinite(parsedCursor)
        ? new Date(parsedCursor - 2000).toISOString()
        : cursor;

      try {
        const response = await apiFetch<RoomSyncResponse>(
          `/api/rooms/${encodeURIComponent(roomCode)}/sync?userId=${encodeURIComponent(
            userId
          )}&after=${encodeURIComponent(after)}`,
          { signal: currentController.signal, cache: "no-store" }
        );
        if (stopped || currentController.signal.aborted) return;

        setMessages((prev) => {
          const next = mergeIncomingRef.current(prev, response.messages);
          messagesRef.current = next;
          return next;
        });
        setUsers(response.users ?? []);
        setRoom(response.room ?? null);
        cursorRef.current = response.cursor;
        failureCount = 0;
        setStatus("online");

        const fullPage = response.messages.length >= 200;
        schedule(fullPage ? 0 : interval());
      } catch (error) {
        if (stopped || currentController.signal.aborted) return;
        if (error instanceof ApiClientError) {
          if (error.status === 410) {
            stopped = true;
            onExpiredRef.current();
            return;
          }
          if (error.status === 404) {
            stopped = true;
            onNotFoundRef.current();
            return;
          }
          if (error.status === 403) {
            stopped = true;
            onForbiddenRef.current?.();
            return;
          }
        }
        const offline = typeof navigator !== "undefined" && navigator.onLine === false;
        failureCount += 1;
        setStatus(offline ? "offline" : "reconnecting");
        if (!offline) {
          const delay = BACKOFF_MS[Math.min(failureCount - 1, BACKOFF_MS.length - 1)];
          schedule(delay);
        }
      } finally {
        inFlight = false;
        if (controller === currentController) controller = null;
        if (queued && !stopped) {
          queued = false;
          schedule(0);
        }
      }
    };

    const refreshNow = () => {
      if (stopped) return;
      if (inFlight) {
        queued = true;
      } else {
        schedule(0);
      }
    };
    pollRef.current = refreshNow;

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshNow();
      } else {
        schedule(SYNC_HIDDEN_INTERVAL_MS);
      }
    };
    const onOnline = () => {
      setStatus("online");
      refreshNow();
    };
    const onOffline = () => {
      clearTimer();
      setStatus("offline");
    };
    const onFocus = () => {
      if (document.visibilityState === "visible") refreshNow();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("focus", onFocus);

    schedule(0);

    return () => {
      stopped = true;
      clearTimer();
      controller?.abort();
      pollRef.current = () => {};
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("focus", onFocus);
    };
  }, [enabled, userId, roomCode]);

  const typingUsers = useMemo(() => {
    const now = Date.now();
    return users.filter((user) => {
      if (user.id === userId) return false;
      if (!user.lastTypingAt) return false;
      const at = Date.parse(user.lastTypingAt);
      return Number.isFinite(at) && now - at <= TYPING_TTL_MS;
    });
  }, [users, userId]);

  return useMemo(
    () => ({
      messages,
      users,
      typingUsers,
      room,
      status,
      hasMore,
      isLoadingOlder,
      applyMessage,
      applyTombstone,
      patchMessage,
      loadOlder,
      refresh,
    }),
    [
      messages,
      users,
      typingUsers,
      room,
      status,
      hasMore,
      isLoadingOlder,
      applyMessage,
      applyTombstone,
      patchMessage,
      loadOlder,
      refresh,
    ]
  );
}
