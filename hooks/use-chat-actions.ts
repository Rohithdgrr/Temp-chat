"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClientError, apiFetch, jsonBody } from "@/lib/client/api";
import { clearRoomIdentity } from "@/lib/client/identity";
import { toggleReaction as toggleReactionPure } from "@/lib/messages/reactions";
import { toast } from "@/components/ui/toaster";
import type { RoomSync } from "@/hooks/use-room-sync";
import type { MessageDTO } from "@/types/message";

export interface PendingText {
  clientId: string;
  content: string;
  replyToId: string | null;
  status: "sending" | "failed";
  error?: string;
}

interface UseChatActionsArgs {
  roomCode: string;
  userId: string;
  userNickname: string;
  sync: RoomSync;
  onRoomEnded: () => void;
}

export interface ChatActions {
  pending: PendingText[];
  sendText(content: string, replyToId?: string | null): void;
  retryText(clientId: string): void;
  dismissPending(clientId: string): void;
  toggleReaction(message: MessageDTO, emoji: string): void;
  deleteMessage(message: MessageDTO): Promise<boolean>;
  togglePin(message: MessageDTO): void;
  notifyTyping(): void;
  leave(): Promise<void>;
  markViewed(messageId: string): Promise<void>;
  vote(messageId: string, optionId: string): Promise<void>;
}

export function useChatActions(args: UseChatActionsArgs): ChatActions {
  const { roomCode, userId, sync, onRoomEnded } = args;
  const [pending, setPending] = useState<PendingText[]>([]);
  const pendingRef = useRef<PendingText[]>([]);
  const lastTypingRef = useRef(0);
  const lastLeaveRef = useRef(0);
  const onRoomEndedRef = useRef(onRoomEnded);
  onRoomEndedRef.current = onRoomEnded;

  const commitPending = useCallback((next: PendingText[]) => {
    pendingRef.current = next;
    setPending(next);
  }, []);

  const { applyMessage, applyTombstone, patchMessage, messages } = sync;

  // Drop pending items once the server message arrives through sync.
  useEffect(() => {
    const confirmed = new Set<string>();
    for (const message of messages) {
      if (message.clientId) confirmed.add(message.clientId);
    }
    if (confirmed.size === 0) return;
    const current = pendingRef.current;
    const next = current.filter((item) => !confirmed.has(item.clientId));
    if (next.length !== current.length) commitPending(next);
  }, [messages, commitPending]);

  const deliver = useCallback(
    (item: PendingText) => {
      void (async () => {
        try {
          const dto = await apiFetch<MessageDTO>(
            `/api/rooms/${encodeURIComponent(roomCode)}/messages`,
            {
              method: "POST",
              ...jsonBody({
                userId,
                clientId: item.clientId,
                type: "text",
                content: item.content,
                replyToId: item.replyToId,
              }),
            }
          );
          applyMessage(dto);
          commitPending(
            pendingRef.current.filter((entry) => entry.clientId !== item.clientId)
          );
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Could not send message";
          if (error instanceof ApiClientError && error.status === 410) {
            onRoomEndedRef.current();
          }
          commitPending(
            pendingRef.current.map((entry) =>
              entry.clientId === item.clientId
                ? { ...entry, status: "failed", error: message }
                : entry
            )
          );
        }
      })();
    },
    [roomCode, userId, applyMessage, commitPending]
  );

  const sendText = useCallback(
    (content: string, replyToId?: string | null) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const item: PendingText = {
        clientId: crypto.randomUUID(),
        content: trimmed.slice(0, 4000),
        replyToId: replyToId ?? null,
        status: "sending",
      };
      commitPending([...pendingRef.current, item]);
      deliver(item);
    },
    [commitPending, deliver]
  );

  const retryText = useCallback(
    (clientId: string) => {
      const item = pendingRef.current.find((entry) => entry.clientId === clientId);
      if (!item || item.status !== "failed") return;
      const next = { ...item, status: "sending" as const, error: undefined };
      commitPending(
        pendingRef.current.map((entry) => (entry.clientId === clientId ? next : entry))
      );
      deliver(next);
    },
    [commitPending, deliver]
  );

  const dismissPending = useCallback(
    (clientId: string) => {
      commitPending(pendingRef.current.filter((entry) => entry.clientId !== clientId));
    },
    [commitPending]
  );

  const toggleReaction = useCallback(
    (message: MessageDTO, emoji: string) => {
      const previous = message.reactions;
      const next = toggleReactionPure(previous, emoji, userId);
      patchMessage(message.id, { reactions: next });
      void (async () => {
        try {
          const dto = await apiFetch<MessageDTO>(
            `/api/rooms/${encodeURIComponent(roomCode)}/messages/${message.id}/react`,
            { method: "POST", ...jsonBody({ emoji, userId }) }
          );
          applyMessage(dto);
        } catch (error) {
          patchMessage(message.id, { reactions: previous });
          toast({
            title: "Reaction failed",
            description: error instanceof Error ? error.message : "Please try again.",
            variant: "destructive",
          });
        }
      })();
    },
    [roomCode, userId, patchMessage, applyMessage]
  );

  const deleteMessage = useCallback(
    async (message: MessageDTO): Promise<boolean> => {
      try {
        const response = await apiFetch<{ id: string; deletedAt: string }>(
          `/api/rooms/${encodeURIComponent(roomCode)}/messages/${message.id}?userId=${encodeURIComponent(
            userId
          )}`,
          { method: "DELETE" }
        );
        applyTombstone(message.id, response.deletedAt);
        return true;
      } catch (error) {
        if (error instanceof ApiClientError && error.status === 410) {
          onRoomEndedRef.current();
        }
        toast({
          title: "Could not delete message",
          description: error instanceof Error ? error.message : "Please try again.",
          variant: "destructive",
        });
        return false;
      }
    },
    [roomCode, userId, applyTombstone]
  );

  const togglePin = useCallback(
    (message: MessageDTO) => {
      const nextPinned = !message.isPinned;
      patchMessage(message.id, { isPinned: nextPinned });
      void (async () => {
        try {
          const dto = await apiFetch<MessageDTO>(
            `/api/rooms/${encodeURIComponent(roomCode)}/messages/${message.id}/pin`,
            { method: "POST", ...jsonBody({ userId, pinned: nextPinned }) }
          );
          applyMessage(dto);
        } catch (error) {
          patchMessage(message.id, { isPinned: message.isPinned });
          toast({
            title: nextPinned ? "Could not pin message" : "Could not unpin message",
            description: error instanceof Error ? error.message : "Please try again.",
            variant: "destructive",
          });
        }
      })();
    },
    [roomCode, userId, patchMessage, applyMessage]
  );

  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingRef.current < 2000) return;
    lastTypingRef.current = now;
    void apiFetch<null>(`/api/rooms/${encodeURIComponent(roomCode)}/typing`, {
      method: "POST",
      ...jsonBody({ userId }),
    }).catch(() => undefined);
  }, [roomCode, userId]);

  const leave = useCallback(async () => {
    const now = Date.now();
    if (now - lastLeaveRef.current < 1000) return;
    lastLeaveRef.current = now;
    try {
      await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
        keepalive: true,
      });
    } catch {
      // best effort
    }
    clearRoomIdentity(roomCode);
    if (typeof window !== "undefined") {
      window.location.assign("/");
    }
  }, [roomCode, userId]);

  const markViewed = useCallback(
    async (messageId: string): Promise<void> => {
      try {
        const response = await apiFetch<{
          deleted: boolean;
          views: number;
          message?: MessageDTO | null;
        }>(
          `/api/rooms/${encodeURIComponent(roomCode)}/messages/${messageId}/view`,
          { method: "POST", ...jsonBody({ userId }) }
        );
        if (response.deleted) {
          applyTombstone(messageId, new Date().toISOString());
        } else if (response.message) {
          applyMessage(response.message);
        }
      } catch (error) {
        if (error instanceof ApiClientError && error.status === 410) {
          onRoomEndedRef.current();
          return;
        }
        toast({
          title: "Could not reveal message",
          description: error instanceof Error ? error.message : "Please try again.",
          variant: "destructive",
        });
      }
    },
    [roomCode, userId, applyTombstone, applyMessage]
  );

  const vote = useCallback(
    async (messageId: string, optionId: string): Promise<void> => {
      try {
        const dto = await apiFetch<MessageDTO>(
          `/api/rooms/${encodeURIComponent(roomCode)}/messages/${messageId}/vote`,
          { method: "POST", ...jsonBody({ optionId, userId }) }
        );
        applyMessage(dto);
      } catch (error) {
        if (error instanceof ApiClientError && error.status === 410) {
          onRoomEndedRef.current();
          return;
        }
        toast({
          title: "Vote failed",
          description: error instanceof Error ? error.message : "Please try again.",
          variant: "destructive",
        });
      }
    },
    [roomCode, userId, applyMessage]
  );

  return {
    pending,
    sendText,
    retryText,
    dismissPending,
    toggleReaction,
    deleteMessage,
    togglePin,
    notifyTyping,
    leave,
    markViewed,
    vote,
  };
}
