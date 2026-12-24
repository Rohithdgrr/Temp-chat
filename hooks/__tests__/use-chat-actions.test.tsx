// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "@/lib/client/api";
import { useChatActions } from "@/hooks/use-chat-actions";
import type { RoomSync } from "@/hooks/use-room-sync";
import type { MessageDTO } from "@/types/message";

vi.mock("@/lib/client/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/client/api")>();
  return { ...actual, apiFetch: vi.fn() };
});

vi.mock("@/components/ui/toaster", () => ({
  toast: vi.fn(),
}));

const fetchMock = vi.mocked(apiFetch);

function makeMessage(overrides: Partial<MessageDTO> = {}): MessageDTO {
  return {
    id: "m1",
    roomId: "r1",
    userId: "u1",
    clientId: null,
    senderName: "Alice",
    type: "text",
    content: "hello",
    attachment: null,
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
    ...overrides,
  };
}

function makeSync(overrides: Partial<RoomSync> = {}): RoomSync {
  return {
    messages: [],
    users: [],
    typingUsers: [],
    room: null,
    status: "online",
    hasMore: false,
    isLoadingOlder: false,
    applyMessage: vi.fn(),
    applyTombstone: vi.fn(),
    patchMessage: vi.fn(),
    loadOlder: vi.fn().mockResolvedValue(undefined),
    refresh: vi.fn(),
    ...overrides,
  };
}

describe("useChatActions", () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("retries failed text with the same clientId and applies the sent DTO", async () => {
    fetchMock
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(makeMessage({ id: "m-new", clientId: "client-1" }));
    const sync = makeSync();
    const { result, unmount } = renderHook(() =>
      useChatActions({
        roomCode: "ABC234",
        userId: "u1",
        userNickname: "Alice",
        sync,
        onRoomEnded: vi.fn(),
      })
    );

    act(() => {
      result.current.sendText("  hello  ");
    });
    await waitFor(() => expect(result.current.pending[0]?.status).toBe("failed"));
    const clientId = result.current.pending[0].clientId;
    expect(result.current.pending[0].content).toBe("hello");

    act(() => {
      result.current.retryText(clientId);
    });
    await waitFor(() => expect(result.current.pending).toEqual([]));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const firstBody = JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body));
    const secondBody = JSON.parse(String((fetchMock.mock.calls[1][1] as RequestInit).body));
    expect(firstBody).toMatchObject({
      userId: "u1",
      clientId,
      type: "text",
      content: "hello",
      replyToId: null,
    });
    expect(secondBody.clientId).toBe(clientId);
    expect(sync.applyMessage).toHaveBeenCalledWith(
      expect.objectContaining({ id: "m-new" })
    );
    unmount();
  });

  it("clears pending text when sync delivers the matching clientId", async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const serverMessage = makeMessage({ id: "m-server", clientId: "pending" });
    const baseSync = makeSync();
    const { result, rerender, unmount } = renderHook(
      ({ sync }) =>
        useChatActions({
          roomCode: "ABC234",
          userId: "u1",
          userNickname: "Alice",
          sync,
          onRoomEnded: vi.fn(),
        }),
      { initialProps: { sync: baseSync } }
    );

    act(() => {
      result.current.sendText("from sync");
    });
    expect(result.current.pending).toHaveLength(1);
    const sentClientId = result.current.pending[0].clientId;

    rerender({
      sync: makeSync({
        messages: [makeMessage({ id: "m-server", clientId: sentClientId })],
      }),
    });
    await waitFor(() => expect(result.current.pending).toEqual([]));
    expect(serverMessage.clientId).toBe("pending");
    unmount();
  });

  it("optimistically toggles reactions and rolls back on failure", async () => {
    fetchMock.mockRejectedValueOnce(new Error("reaction failed"));
    const sync = makeSync();
    const message = makeMessage({ reactions: {} });
    const { result, unmount } = renderHook(() =>
      useChatActions({
        roomCode: "ABC234",
        userId: "u1",
        userNickname: "Alice",
        sync,
        onRoomEnded: vi.fn(),
      })
    );

    act(() => {
      result.current.toggleReaction(message, "👍");
    });

    expect(sync.patchMessage).toHaveBeenNthCalledWith(1, "m1", {
      reactions: { "👍": { count: 1, users: ["u1"] } },
    });
    await waitFor(() =>
      expect(sync.patchMessage).toHaveBeenNthCalledWith(2, "m1", {
        reactions: {},
      })
    );
    const { toast } = await import("@/components/ui/toaster");
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Reaction failed", variant: "destructive" })
    );
    unmount();
  });

  it("deletes messages and applies the tombstone", async () => {
    fetchMock.mockResolvedValueOnce({
      id: "m1",
      deletedAt: "2026-01-01T00:00:05.000Z",
    });
    const sync = makeSync();
    const { result, unmount } = renderHook(() =>
      useChatActions({
        roomCode: "ABC234",
        userId: "u1",
        userNickname: "Alice",
        sync,
        onRoomEnded: vi.fn(),
      })
    );

    let deleted = false;
    await act(async () => {
      deleted = await result.current.deleteMessage(makeMessage());
    });
    expect(deleted).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/rooms/ABC234/messages/m1?userId=u1",
      expect.objectContaining({ method: "DELETE" })
    );
    expect(sync.applyTombstone).toHaveBeenCalledWith(
      "m1",
      "2026-01-01T00:00:05.000Z"
    );
    unmount();
  });
});
