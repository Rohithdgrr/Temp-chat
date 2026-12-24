// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getRoomIdentity, saveRoomIdentity } from "@/lib/client/identity";

const replace = vi.fn();
const prefetch = vi.fn();
let searchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, prefetch, push: vi.fn(), back: vi.fn() }),
  useSearchParams: () => searchParams,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import CreatePage from "@/app/create/page";
import JoinPage from "@/app/join/page";

const ROOM_RESPONSE = {
  code: "ABC234",
  userId: "123e4567-e89b-12d3-a456-426614174000",
  nickname: "Guest",
  expiresAt: "2026-12-25T00:00:00.000Z",
  maxUsers: 31,
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("CreatePage", () => {
  beforeEach(() => {
    replace.mockReset();
    prefetch.mockReset();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("creates a room in one request, stores identity, and navigates straight to chat", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(ROOM_RESPONSE));
    vi.stubGlobal("fetch", fetchMock);

    render(<CreatePage />);
    fireEvent.click(screen.getByRole("button", { name: "Create Room" }));

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/chat/ABC234?share=1")
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/rooms/create");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "POST" });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual({
      expiryMinutes: 1440,
      maxUsers: 31,
    });
    expect(getRoomIdentity("ABC234")).toEqual({
      userId: ROOM_RESPONSE.userId,
      nickname: ROOM_RESPONSE.nickname,
      expiresAt: ROOM_RESPONSE.expiresAt,
    });
  });

  it("sends the chosen nickname, duration, and participant limit", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ ...ROOM_RESPONSE, nickname: "Alice" }, 201));
    vi.stubGlobal("fetch", fetchMock);

    render(<CreatePage />);
    fireEvent.change(screen.getByLabelText(/Your Name/), {
      target: { value: "  Alice  " },
    });
    fireEvent.click(screen.getByRole("button", { name: /1 Hour/ }));
    fireEvent.click(screen.getByRole("button", { name: "Decrease max participants" }));
    fireEvent.click(screen.getByRole("button", { name: "Create Room" }));

    await waitFor(() => expect(replace).toHaveBeenCalledTimes(1));
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual({
      nickname: "Alice",
      expiryMinutes: 60,
      maxUsers: 30,
    });
  });

  it("shows a server error and stays on the page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({ error: "Database not configured", code: "DATABASE_NOT_CONFIGURED" }, 500)
      )
    );

    render(<CreatePage />);
    fireEvent.click(screen.getByRole("button", { name: "Create Room" }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Database not configured")
    );
    expect(replace).not.toHaveBeenCalled();
  });
});

describe("JoinPage", () => {
  beforeEach(() => {
    replace.mockReset();
    prefetch.mockReset();
    window.localStorage.clear();
    searchParams = new URLSearchParams("code=ABC234");
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("prefills the code from the invite link and joins with one request", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(ROOM_RESPONSE, 201));
    vi.stubGlobal("fetch", fetchMock);

    render(<JoinPage />);

    await waitFor(() =>
      expect(screen.getByLabelText("Room code character 1")).toHaveValue("A")
    );
    expect(screen.getByLabelText("Room code character 6")).toHaveValue("4");

    fireEvent.click(screen.getByRole("button", { name: /Join Room/ }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/chat/ABC234"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/rooms/join");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual({
      code: "ABC234",
    });
    expect(getRoomIdentity("ABC234")?.nickname).toBe("Guest");
  });

  it("offers Continue as <nickname> when this browser already joined", async () => {
    saveRoomIdentity("ABC234", {
      userId: ROOM_RESPONSE.userId,
      nickname: "Alice",
      expiresAt: ROOM_RESPONSE.expiresAt,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<JoinPage />);

    const continueButton = await screen.findByRole("button", {
      name: "Continue as Alice",
    });
    fireEvent.click(continueButton);

    expect(replace).toHaveBeenCalledWith("/chat/ABC234");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Room code character 1")).toBeDisabled();
  });

  it("shows room-not-found feedback and keeps the entered code", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({ error: "Room not found", code: "ROOM_NOT_FOUND" }, 404)
      )
    );

    render(<JoinPage />);
    await waitFor(() =>
      expect(screen.getByLabelText("Room code character 1")).toHaveValue("A")
    );
    fireEvent.click(screen.getByRole("button", { name: /Join Room/ }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Room not found. Check the code and try again."
      )
    );
    expect(replace).not.toHaveBeenCalled();
  });
});
