// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, apiFetch, jsonBody } from "@/lib/client/api";
import { UploadError, putFileWithProgress } from "@/lib/client/upload";
import { MAX_FILE_SIZE } from "@/lib/constants";
import { useUploadQueue } from "@/hooks/use-upload-queue";
import type { MessageDTO } from "@/types/message";

vi.mock("@/lib/client/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/client/api")>();
  return { ...actual, apiFetch: vi.fn() };
});

vi.mock("@/lib/client/upload", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/client/upload")>();
  return { ...actual, putFileWithProgress: vi.fn() };
});

vi.mock("@/components/ui/toaster", () => ({
  toast: vi.fn(),
}));

const fetchMock = vi.mocked(apiFetch);
const putMock = vi.mocked(putFileWithProgress);

const message: MessageDTO = {
  id: "msg-1",
  roomId: "room-1",
  userId: "user-1",
  clientId: "client-1",
  senderName: "Alice",
  type: "image",
  content: "pic.png",
  attachment: {
    fileId: "file-1",
    name: "pic.png",
    size: 4,
    mime: "image/png",
    kind: "image",
  },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  deletedAt: null,
  replyToId: null,
  reactions: {},
  isPinned: false,
  isAnonymous: false,
  isBlurred: false,
  burnAfterReading: 0,
  maxViews: 0,
  viewCount: 0,
  expiresAt: null,
  pollOptions: null,
};

function pngFile() {
  return new File(["data"], "pic.png", { type: "image/png" });
}

describe("useUploadQueue", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    putMock.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("rejects empty and oversized files before enqueueing", async () => {
    const { toast } = await import("@/components/ui/toaster");
    const onSent = vi.fn();
    const { result, unmount } = renderHook(() =>
      useUploadQueue({ roomCode: "ABC123", userId: "user-1", onSent })
    );

    const empty = new File([], "empty.txt", { type: "text/plain" });
    const huge = pngFile();
    Object.defineProperty(huge, "size", { value: MAX_FILE_SIZE + 1 });

    let ids: string[] = [];
    act(() => {
      ids = result.current.enqueue([{ file: empty }, { file: huge }]);
    });

    expect(ids).toEqual([]);
    expect(result.current.items).toEqual([]);
    expect(toast).toHaveBeenCalledTimes(2);
    expect(putMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    unmount();
  });

  it("presigns, uploads to R2, finalizes the message, and removes the item", async () => {
    const onSent = vi.fn();
    fetchMock
      .mockResolvedValueOnce({
        fileId: "file-1",
        uploadUrl: "https://r2.example/put",
        headers: { "Content-Type": "image/png" },
      })
      .mockResolvedValueOnce(message);
    putMock.mockReturnValue({
      promise: Promise.resolve(),
      abort: vi.fn(),
    });

    const { result, unmount } = renderHook(() =>
      useUploadQueue({ roomCode: "ABC123", userId: "user-1", onSent })
    );

    let ids: string[] = [];
    await act(async () => {
      ids = result.current.enqueue([{ file: pngFile(), replyToId: "msg-0" }]);
    });
    expect(ids).toHaveLength(1);

    await waitFor(() => expect(onSent).toHaveBeenCalledTimes(1));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/rooms/ABC123/files");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "POST",
      ...jsonBody({
        userId: "user-1",
        name: "pic.png",
        mime: "image/png",
        size: 4,
      }),
    });

    expect(putMock).toHaveBeenCalledTimes(1);
    expect(putMock.mock.calls[0][0]).toMatchObject({
      uploadUrl: "https://r2.example/put",
      headers: { "Content-Type": "image/png" },
    });

    expect(fetchMock.mock.calls[1][0]).toBe("/api/rooms/ABC123/messages");
    const payload = JSON.parse(
      String((fetchMock.mock.calls[1][1] as RequestInit).body)
    );
    expect(payload).toEqual({
      userId: "user-1",
      clientId: ids[0],
      type: "image",
      content: "",
      replyToId: "msg-0",
      fileId: "file-1",
    });

    expect(onSent).toHaveBeenCalledWith(
      expect.objectContaining({ clientId: ids[0], name: "pic.png", replyToId: "msg-0" }),
      message
    );
    await waitFor(() => expect(result.current.items).toEqual([]));
    unmount();
  });

  it("retries a retryable failure once before marking the item as error", async () => {
    fetchMock
      .mockRejectedValueOnce(new ApiClientError(503, "STORAGE", "Temporarily unavailable"))
      .mockResolvedValueOnce({
        fileId: "file-1",
        uploadUrl: "https://r2.example/put",
        headers: { "Content-Type": "image/png" },
      });
    putMock.mockReturnValue({
      promise: Promise.reject(new UploadError("Network error during upload", { status: 0, retryable: true })),
      abort: vi.fn(),
    });

    const onSent = vi.fn();
    const { result, unmount } = renderHook(() =>
      useUploadQueue({ roomCode: "ABC123", userId: "user-1", onSent })
    );

    await act(async () => {
      result.current.enqueue([{ file: pngFile() }]);
    });

    await waitFor(() => expect(result.current.items[0]?.status).toBe("error"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(putMock).toHaveBeenCalledTimes(1);
    expect(result.current.items[0]?.error).toContain("Network error during upload");
    expect(onSent).not.toHaveBeenCalled();
    unmount();
  });

  it("aborts an in-flight upload when cancelled", async () => {
    fetchMock.mockResolvedValueOnce({
      fileId: "file-1",
      uploadUrl: "https://r2.example/put",
      headers: { "Content-Type": "image/png" },
    });

    let rejectUpload: ((error: Error) => void) | undefined;
    const promise = new Promise<void>((_, reject) => {
      rejectUpload = reject;
    });
    const abort = vi.fn(() => {
      rejectUpload?.(new UploadError("Upload cancelled"));
    });
    putMock.mockReturnValue({ promise, abort });

    const onSent = vi.fn();
    const { result, unmount } = renderHook(() =>
      useUploadQueue({ roomCode: "ABC123", userId: "user-1", onSent })
    );

    let id = "";
    await act(async () => {
      [id] = result.current.enqueue([{ file: pngFile() }]);
    });
    await waitFor(() => expect(putMock).toHaveBeenCalledTimes(1));

    await act(async () => {
      result.current.cancel(id);
    });
    expect(abort).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(result.current.items[0]?.status).toBe("canceled"));
    expect(onSent).not.toHaveBeenCalled();
    unmount();
  });

  it("uses type voice and durationMs for voice notes", async () => {
    fetchMock
      .mockResolvedValueOnce({
        fileId: "file-v",
        uploadUrl: "https://r2.example/put",
        headers: { "Content-Type": "audio/webm" },
      })
      .mockResolvedValueOnce({ ...message, type: "voice", content: "voice.webm" });
    putMock.mockReturnValue({ promise: Promise.resolve(), abort: vi.fn() });

    const onSent = vi.fn();
    const { result, unmount } = renderHook(() =>
      useUploadQueue({ roomCode: "ABC123", userId: "user-1", onSent })
    );

    const voice = new File(["audio"], "voice.webm", { type: "audio/webm" });
    await act(async () => {
      result.current.enqueue([{ file: voice, requestType: "voice", durationMs: 4200 }]);
    });
    await waitFor(() => expect(onSent).toHaveBeenCalledTimes(1));

    const presign = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    expect(presign).toMatchObject({ name: "voice.webm", durationMs: 4200 });
    const finalized = JSON.parse(String((fetchMock.mock.calls[1][1] as RequestInit).body));
    expect(finalized).toMatchObject({
      type: "voice",
      fileId: "file-v",
      durationMs: 4200,
    });
    unmount();
  });
});
