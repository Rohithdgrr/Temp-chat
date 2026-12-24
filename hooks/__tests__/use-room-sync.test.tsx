// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, apiFetch } from "@/lib/client/api";
import { useRoomSync } from "@/hooks/use-room-sync";
import type { MessageDTO, RoomSyncResponse } from "@/types/message";

vi.mock("@/lib/client/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/client/api")>();
  return { ...actual, apiFetch: vi.fn() };
});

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

function makeSync(overrides: Partial<RoomSyncResponse> = {}): RoomSyncResponse {
  return {
    cursor: "2026-01-01T00:00:11.000Z",
    serverTime: "2026-01-01T00:00:11.000Z",
    messages: [],
    users: [],
    room: { status: "active", expiresAt: "2026-01-02T00:00:00.000Z" },
    ...overrides,
  };
}

describe("useRoomSync", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("polls with a 2s overlap window and merges returned messages", async () => {
    const incoming = makeMessage({ id: "m2", content: "new" });
    fetchMock.mockResolvedValue(makeSync({ messages: [incoming] }));

    const { result, unmount } = renderHook(() =>
      useRoomSync({
        roomCode: "ABC123",
        userId: "u1",
        initialMessages: [makeMessage()],
        initialCursor: "2026-01-01T00:00:10.000Z",
        enabled: true,
        onExpired: vi.fn(),
        onNotFound: vi.fn(),
      })
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toContain("/api/rooms/ABC123/sync");
    expect(url).toContain("userId=u1");
    expect(url).toContain("after=2026-01-01T00%3A00%3A08.000Z");
    expect(result.current.messages.map((m) => m.id)).toEqual(["m1", "m2"]);

    // Next poll is scheduled at the visible interval, not immediately.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1499);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    unmount();
  });

  it("removes tombstones and applies newer updates only", async () => {
    const updated = makeMessage({
      content: "updated",
      updatedAt: "2026-01-01T00:00:05.000Z",
    });
    const older = makeMessage({
      id: "m3",
      content: "stale",
      updatedAt: "2026-01-01T00:00:01.000Z",
    });
    const initial = [
      makeMessage({ id: "m1" }),
      makeMessage({ id: "m2" }),
      makeMessage({
        id: "m3",
        content: "fresh",
        updatedAt: "2026-01-01T00:00:09.000Z",
      }),
    ];

    fetchMock.mockResolvedValue(
      makeSync({
        messages: [
          { id: "m2", updatedAt: "2026-01-01T00:00:06.000Z", deletedAt: "2026-01-01T00:00:06.000Z" },
          updated,
          older,
        ],
      })
    );

    const { result, unmount } = renderHook(() =>
      useRoomSync({
        roomCode: "ABC123",
        userId: "u1",
        initialMessages: initial,
        initialCursor: "2026-01-01T00:00:10.000Z",
        enabled: true,
        onExpired: vi.fn(),
        onNotFound: vi.fn(),
      })
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.messages.find((m) => m.id === "m1")?.content).toBe("updated");
    expect(result.current.messages.find((m) => m.id === "m2")).toBeUndefined();
    expect(result.current.messages.find((m) => m.id === "m3")?.content).toBe("fresh");
    expect(result.current.messages.find((m) => m.id === "m1")?.content).toBe("updated");
    unmount();
  });

  it("surfaces 403/410/404 responses and stops polling", async () => {
    const onForbidden = vi.fn();
    const onExpired = vi.fn();
    const onNotFound = vi.fn();

    fetchMock.mockRejectedValueOnce(
      new ApiClientError(403, "NOT_A_MEMBER", "Not a member")
    );
    const forbidden = renderHook(() =>
      useRoomSync({
        roomCode: "ABC123",
        userId: "u1",
        initialMessages: [],
        initialCursor: "2026-01-01T00:00:10.000Z",
        enabled: true,
        onExpired,
        onNotFound,
        onForbidden,
      })
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(onForbidden).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    forbidden.unmount();

    fetchMock.mockReset();
    fetchMock.mockRejectedValueOnce(
      new ApiClientError(410, "ROOM_EXPIRED", "Expired")
    );
    const expired = renderHook(() =>
      useRoomSync({
        roomCode: "ABC123",
        userId: "u1",
        initialMessages: [],
        initialCursor: "2026-01-01T00:00:10.000Z",
        enabled: true,
        onExpired,
        onNotFound,
      })
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(onExpired).toHaveBeenCalledTimes(1);
    expired.unmount();

    fetchMock.mockReset();
    fetchMock.mockRejectedValueOnce(
      new ApiClientError(404, "ROOM_NOT_FOUND", "Missing")
    );
    const missing = renderHook(() =>
      useRoomSync({
        roomCode: "ABC123",
        userId: "u1",
        initialMessages: [],
        initialCursor: "2026-01-01T00:00:10.000Z",
        enabled: true,
        onExpired,
        onNotFound,
      })
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(onNotFound).toHaveBeenCalledTimes(1);
    missing.unmount();
  });

  it("loads older messages using the oldest timestamp", async () => {
    const initial = makeMessage({
      id: "m2",
      createdAt: "2026-01-01T00:00:05.000Z",
    });
    const older = makeMessage({
      id: "m1",
      content: "older",
      createdAt: "2026-01-01T00:00:01.000Z",
    });
    fetchMock
      .mockResolvedValueOnce(makeSync({ messages: [] }))
      .mockResolvedValueOnce({ messages: [older], hasMore: false, nextBefore: null });

    const { result, unmount } = renderHook(() =>
      useRoomSync({
        roomCode: "ABC123",
        userId: "u1",
        initialMessages: [initial],
        initialCursor: "2026-01-01T00:00:10.000Z",
        initialHasMore: true,
        enabled: true,
        onExpired: vi.fn(),
        onNotFound: vi.fn(),
      })
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      await result.current.loadOlder();
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe(
      "/api/rooms/ABC123/messages?before=2026-01-01T00%3A00%3A05.000Z&limit=50"
    );
    expect(result.current.messages.map((m) => m.id)).toEqual(["m1", "m2"]);
    expect(result.current.hasMore).toBe(false);
    unmount();
  });

  it("backs off on network errors and returns to online on success", async () => {
    fetchMock
      .mockRejectedValueOnce(new ApiClientError(0, "NETWORK_ERROR", "Offline"))
      .mockResolvedValueOnce(makeSync());

    const { result, unmount } = renderHook(() =>
      useRoomSync({
        roomCode: "ABC123",
        userId: "u1",
        initialMessages: [],
        initialCursor: "2026-01-01T00:00:10.000Z",
        enabled: true,
        onExpired: vi.fn(),
        onNotFound: vi.fn(),
      })
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe("reconnecting");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe("online");
    unmount();
  });
});
