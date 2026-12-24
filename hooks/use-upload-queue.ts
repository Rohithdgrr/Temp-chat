"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClientError, apiFetch, jsonBody } from "@/lib/client/api";
import { putFileWithProgress, UploadError } from "@/lib/client/upload";
import { MAX_FILE_SIZE } from "@/lib/constants";
import { classifyMime } from "@/lib/files/classify";
import { formatBytes } from "@/lib/utils";
import { toast } from "@/components/ui/toaster";
import type { AttachmentKind, MessageDTO } from "@/types/message";

export type UploadStatus =
  | "queued"
  | "requesting"
  | "uploading"
  | "finalizing"
  | "error"
  | "canceled";

export interface UploadItem {
  clientId: string;
  file: File;
  kind: AttachmentKind;
  previewUrl: string | null;
  progress: number;
  status: UploadStatus;
  error?: string;
  durationMs?: number;
  replyToId?: string | null;
  requestType?: "voice";
  name: string;
  size: number;
}

interface EnqueueInput {
  file: File;
  durationMs?: number;
  requestType?: "voice";
  replyToId?: string | null;
}

interface UseUploadQueueArgs {
  roomCode: string;
  userId: string | null;
  onSent: (item: UploadItem, message: MessageDTO) => void;
}

export interface UploadQueueState {
  items: UploadItem[];
  enqueue: (inputs: EnqueueInput[]) => string[];
  cancel: (clientId: string) => void;
  retry: (clientId: string) => void;
  dismiss: (clientId: string) => void;
}

const MAX_CONCURRENCY = 2;
const ACTIVE_STATUSES: UploadStatus[] = ["requesting", "uploading", "finalizing"];

function makePreviewUrl(file: File, kind: AttachmentKind): string | null {
  if (kind !== "image" && kind !== "video" && kind !== "audio") return null;
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return null;
  try {
    return URL.createObjectURL(file);
  } catch {
    return null;
  }
}

function revokePreview(url: string | null) {
  if (!url) return;
  if (typeof URL === "undefined" || typeof URL.revokeObjectURL !== "function") return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    // ignore
  }
}

function friendlyError(error: unknown): string {
  if (error instanceof UploadError) {
    if (error.status === undefined || error.status === 0) {
      return "Network error during upload. Check your connection and storage CORS, then retry.";
    }
    return error.message;
  }
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error) return error.message;
  return "Upload failed. Please try again.";
}

function isRetryable(error: unknown): boolean {
  if (error instanceof UploadError) {
    return error.retryable || error.status === 403;
  }
  if (error instanceof ApiClientError) {
    return error.status === 0 || error.status >= 500;
  }
  return false;
}

export function useUploadQueue({
  roomCode,
  userId,
  onSent,
}: UseUploadQueueArgs): UploadQueueState {
  const [items, setItems] = useState<UploadItem[]>([]);
  const itemsRef = useRef<UploadItem[]>([]);
  const roomCodeRef = useRef(roomCode);
  const userIdRef = useRef(userId);
  const onSentRef = useRef(onSent);
  roomCodeRef.current = roomCode;
  userIdRef.current = userId;
  onSentRef.current = onSent;

  const activeGenRef = useRef<Map<string, number>>(new Map());
  const generationRef = useRef<Map<string, number>>(new Map());
  const abortsRef = useRef<Map<string, () => void>>(new Map());
  const canceledRef = useRef<Set<string>>(new Set());
  const pumpRef = useRef<() => void>(() => {});

  const commit = useCallback((next: UploadItem[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const updateItem = useCallback(
    (clientId: string, patch: Partial<UploadItem>) => {
      const current = itemsRef.current;
      let changed = false;
      const next = current.map((item) => {
        if (item.clientId !== clientId) return item;
        changed = true;
        return { ...item, ...patch };
      });
      if (changed) commit(next);
    },
    [commit]
  );

  const removeItem = useCallback(
    (clientId: string) => {
      const found = itemsRef.current.find((item) => item.clientId === clientId);
      if (found) revokePreview(found.previewUrl);
      commit(itemsRef.current.filter((item) => item.clientId !== clientId));
    },
    [commit]
  );

  const startItem = useCallback(
    async (item: UploadItem) => {
      const clientId = item.clientId;
      if (activeGenRef.current.has(clientId)) return;

      const generation = (generationRef.current.get(clientId) ?? 0) + 1;
      generationRef.current.set(clientId, generation);
      activeGenRef.current.set(clientId, generation);
      canceledRef.current.delete(clientId);

      const isCurrent = () =>
        generationRef.current.get(clientId) === generation && !canceledRef.current.has(clientId);

      try {
        const uid = userIdRef.current;
        if (!uid) {
          updateItem(clientId, { status: "error", error: "Not connected as a room member." });
          return;
        }

        let attempt = 0;
        let succeeded = false;

        while (attempt < 2 && !succeeded) {
          attempt += 1;
          try {
            if (!isCurrent()) return;
            updateItem(clientId, { status: "requesting", progress: 0, error: undefined });

            const presign = await apiFetch<{
              fileId: string;
              uploadUrl: string;
              headers: Record<string, string>;
            }>(`/api/rooms/${encodeURIComponent(roomCodeRef.current)}/files`, {
              method: "POST",
              ...jsonBody({
                userId: uid,
                name: item.file.name,
                mime: item.file.type || "application/octet-stream",
                size: item.file.size,
                ...(item.durationMs !== undefined ? { durationMs: item.durationMs } : {}),
              }),
            });
            if (!isCurrent()) return;

            updateItem(clientId, { status: "uploading", progress: 0 });
            const handle = putFileWithProgress({
              file: item.file,
              uploadUrl: presign.uploadUrl,
              headers: presign.headers,
              onProgress: (percent) => {
                if (!isCurrent()) return;
                updateItem(clientId, { progress: Math.min(99, percent) });
              },
            });
            abortsRef.current.set(clientId, handle.abort);
            try {
              await handle.promise;
            } finally {
              abortsRef.current.delete(clientId);
            }
            if (!isCurrent()) return;

            updateItem(clientId, { status: "finalizing", progress: 100 });

            const type = item.requestType === "voice" ? "voice" : item.kind;
            const message = await apiFetch<MessageDTO>(
              `/api/rooms/${encodeURIComponent(roomCodeRef.current)}/messages`,
              {
                method: "POST",
                ...jsonBody({
                  userId: uid,
                  clientId,
                  type,
                  content: "",
                  replyToId: item.replyToId ?? null,
                  fileId: presign.fileId,
                  ...(item.durationMs !== undefined ? { durationMs: item.durationMs } : {}),
                }),
              }
            );
            if (!isCurrent()) return;

            succeeded = true;
            onSentRef.current(item, message);
            removeItem(clientId);
          } catch (error) {
            if (!isCurrent()) return;
            if (attempt < 2 && isRetryable(error)) continue;
            updateItem(clientId, { status: "error", error: friendlyError(error) });
            break;
          }
        }
      } finally {
        if (activeGenRef.current.get(clientId) === generation) {
          activeGenRef.current.delete(clientId);
        }
        pumpRef.current();
      }
    },
    [removeItem, updateItem]
  );

  const pump = useCallback(() => {
    let slots = MAX_CONCURRENCY - activeGenRef.current.size;
    if (slots <= 0) return;
    const queued = itemsRef.current.filter(
      (item) => item.status === "queued" && !canceledRef.current.has(item.clientId)
    );
    for (const item of queued) {
      if (slots <= 0) break;
      if (activeGenRef.current.has(item.clientId)) continue;
      slots -= 1;
      void startItem(item);
    }
  }, [startItem]);

  pumpRef.current = pump;

  useEffect(() => {
    return () => {
      for (const abort of abortsRef.current.values()) {
        try {
          abort();
        } catch {
          // ignore
        }
      }
      abortsRef.current.clear();
    };
  }, []);

  const enqueue = useCallback(
    (inputs: EnqueueInput[]): string[] => {
      const added: UploadItem[] = [];
      for (const input of inputs) {
        const file = input.file;
        if (!file || file.size <= 0) {
          toast({
            title: "Can't upload empty file",
            description: file?.name ? `${file.name} is 0 bytes.` : undefined,
            variant: "destructive",
          });
          continue;
        }
        if (file.size > MAX_FILE_SIZE) {
          toast({
            title: "File too large",
            description: `${file.name} is larger than ${formatBytes(MAX_FILE_SIZE)}.`,
            variant: "destructive",
          });
          continue;
        }
        let clientId: string;
        try {
          clientId = crypto.randomUUID();
        } catch {
          clientId = `${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random()
            .toString(16)
            .slice(2)}-${Math.random().toString(16).slice(2)}-${Math.random()
            .toString(16)
            .slice(2)}`;
        }
        const kind = classifyMime(file.type, file.name);
        added.push({
          clientId,
          file,
          kind,
          previewUrl: makePreviewUrl(file, kind),
          progress: 0,
          status: "queued",
          durationMs: input.durationMs,
          replyToId: input.replyToId ?? null,
          requestType: input.requestType,
          name: file.name,
          size: file.size,
        });
      }
      if (added.length === 0) return [];
      commit([...itemsRef.current, ...added]);
      queueMicrotask(() => pumpRef.current());
      return added.map((item) => item.clientId);
    },
    [commit]
  );

  const cancel = useCallback(
    (clientId: string) => {
      const item = itemsRef.current.find((entry) => entry.clientId === clientId);
      if (!item) return;
      if (item.status === "finalizing" || item.status === "error" || item.status === "canceled") {
        return;
      }
      if (item.status === "queued") {
        updateItem(clientId, { status: "canceled", error: undefined });
        return;
      }
      canceledRef.current.add(clientId);
      const nextGen = (generationRef.current.get(clientId) ?? 0) + 1;
      generationRef.current.set(clientId, nextGen);
      activeGenRef.current.delete(clientId);
      const abort = abortsRef.current.get(clientId);
      abortsRef.current.delete(clientId);
      try {
        abort?.();
      } catch {
        // ignore
      }
      updateItem(clientId, { status: "canceled", error: undefined });
      pumpRef.current();
    },
    [updateItem]
  );

  const retry = useCallback(
    (clientId: string) => {
      const item = itemsRef.current.find((entry) => entry.clientId === clientId);
      if (!item || (item.status !== "error" && item.status !== "canceled")) return;
      canceledRef.current.delete(clientId);
      activeGenRef.current.delete(clientId);
      updateItem(clientId, { status: "queued", error: undefined, progress: 0 });
      pumpRef.current();
    },
    [updateItem]
  );

  const dismiss = useCallback(
    (clientId: string) => {
      const item = itemsRef.current.find((entry) => entry.clientId === clientId);
      if (!item) return;
      if (ACTIVE_STATUSES.includes(item.status)) cancel(clientId);
      removeItem(clientId);
    },
    [cancel, removeItem]
  );

  return { items, enqueue, cancel, retry, dismiss };
}
