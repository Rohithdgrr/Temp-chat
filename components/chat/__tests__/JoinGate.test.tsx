// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const replace = vi.fn();
const prefetch = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, prefetch, push: vi.fn(), back: vi.fn() }),
}));

import { JoinGate } from "@/components/chat/JoinGate";
import { getRoomIdentity } from "@/lib/client/identity";

const JOINED = {
  code: "ABC234",
  userId: "123e4567-e89b-12d3-a456-426614174000",
  nickname: "Bob",
  expiresAt: "2026-12-25T00:00:00.000Z",
  maxUsers: 4,
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("JoinGate", () => {
  beforeEach(() => {
    replace.mockReset();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("joins in place, persists identity, and notifies the room", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(JOINED, 201));
    vi.stubGlobal("fetch", fetchMock);
    const onJoined = vi.fn();

    render(
      <JoinGate
        roomCode="abc234"
        expiresAt="2026-12-25T00:00:00.000Z"
        onJoined={onJoined}
      />
    );

    expect(screen.getByText("ABC-234")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Your name"), {
      target: { value: "  Bob  " },
    });
    fireEvent.click(screen.getByRole("button", { name: /join room/i }));

    await waitFor(() => expect(onJoined).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/rooms/join");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "ABC234", nickname: "Bob" }),
    });
    expect(onJoined).toHaveBeenCalledWith({
      userId: JOINED.userId,
      nickname: "Bob",
      expiresAt: JOINED.expiresAt,
    });
    expect(getRoomIdentity("ABC234")).toEqual({
      userId: JOINED.userId,
      nickname: "Bob",
      expiresAt: JOINED.expiresAt,
    });
  });

  it("redirects to the ended page on an expired room", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({ error: "Room has expired", code: "ROOM_EXPIRED" }, 410)
      )
    );
    const onJoined = vi.fn();

    render(<JoinGate roomCode="ABC234" onJoined={onJoined} />);
    fireEvent.click(screen.getByRole("button", { name: /join room/i }));

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/ended?code=ABC234")
    );
    expect(screen.getByRole("alert")).toHaveTextContent("expired");
    expect(onJoined).not.toHaveBeenCalled();
    expect(getRoomIdentity("ABC234")).toBeNull();
  });

  it("shows room full errors without saving identity", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({ error: "Room is full", code: "ROOM_FULL" }, 403)
      )
    );

    render(<JoinGate roomCode="ABC234" onJoined={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /join room/i }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Room is full")
    );
    expect(replace).not.toHaveBeenCalled();
  });
});
