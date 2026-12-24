// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatInput } from "@/components/chat/ChatInput";
import type { MessageDTO } from "@/types/message";

function installMatchMedia(opts: { coarse?: boolean; small?: boolean } = {}) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("pointer: coarse")
        ? Boolean(opts.coarse)
        : query.includes("max-width")
          ? Boolean(opts.small)
          : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  );
}

const replyTarget: MessageDTO = {
  id: "m1",
  roomId: "r1",
  userId: "u1",
  clientId: null,
  senderName: "Alice",
  type: "text",
  content: "Original message",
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
};

function renderInput(overrides: Partial<React.ComponentProps<typeof ChatInput>> = {}) {
  const props = {
    onSend: vi.fn(),
    onTyping: vi.fn(),
    onPickFiles: vi.fn(),
    onSendVoice: vi.fn(),
    replyTo: null,
    onCancelReply: vi.fn(),
    ...overrides,
  };
  render(<ChatInput {...props} />);
  return { ...props, textarea: screen.getByRole("textbox", { name: "Message" }) };
}

describe("ChatInput keyboard behavior", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("sends on Enter, clears the composer, and reports typing", () => {
    installMatchMedia();
    const { textarea, onSend, onTyping } = renderInput();

    fireEvent.change(textarea, { target: { value: "  hello world  " } });
    expect(onTyping).toHaveBeenCalled();
    fireEvent.keyDown(textarea, { key: "Enter" });

    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend).toHaveBeenCalledWith("hello world");
    expect((textarea as HTMLTextAreaElement).value).toBe("");
  });

  it("does not send on Shift+Enter or while composing", () => {
    installMatchMedia();
    const { textarea, onSend } = renderInput();
    fireEvent.change(textarea, { target: { value: "line" } });

    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();

    const event = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(event, "isComposing", { value: true });
    textarea.dispatchEvent(event);
    expect(onSend).not.toHaveBeenCalled();

    expect((textarea as HTMLTextAreaElement).value).toBe("line");
  });

  it("does not send on Enter on coarse-pointer touch devices", () => {
    installMatchMedia({ coarse: true });
    const { textarea, onSend } = renderInput();
    fireEvent.change(textarea, { target: { value: "mobile" } });
    fireEvent.keyDown(textarea, { key: "Enter" });

    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Send message" })).toBeEnabled();
  });

  it("cancels an active reply on Escape and shows the reply bar", () => {
    installMatchMedia();
    const { textarea, onCancelReply } = renderInput({ replyTo: replyTarget });

    expect(screen.getByText(/Replying to Alice/)).toBeInTheDocument();
    fireEvent.keyDown(textarea, { key: "Escape" });
    expect(onCancelReply).toHaveBeenCalledTimes(1);
  });

  it("pastes files into the upload callback", () => {
    installMatchMedia();
    const { textarea, onPickFiles } = renderInput();
    const file = new File(["x"], "paste.png", { type: "image/png" });

    fireEvent.paste(textarea, {
      clipboardData: { files: [file] },
    });
    expect(onPickFiles).toHaveBeenCalledWith([file]);
  });

  it("disables composer when the room is expired", () => {
    installMatchMedia();
    render(
      <ChatInput
        onSend={vi.fn()}
        onTyping={vi.fn()}
        onPickFiles={vi.fn()}
        onSendVoice={vi.fn()}
        replyTo={null}
        onCancelReply={vi.fn()}
        disabled
      />
    );
    expect(screen.getByRole("textbox", { name: "Message" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Add attachment" })).toBeDisabled();
  });
});
