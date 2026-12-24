"use client";

import { useEffect, useRef, useState } from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Loader2, Mic, Plus, Reply, Send, Smile, X } from "lucide-react";
import { AttachSheet } from "@/components/chat/AttachSheet";
import { EmojiPicker } from "@/components/chat/EmojiPicker";
import { VoiceRecorderBar } from "@/components/chat/VoiceRecorder";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { MAX_MESSAGE_LENGTH, MAX_VOICE_DURATION_MS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { MessageDTO } from "@/types/message";

export interface ChatInputProps {
  onSend: (text: string) => void;
  onTyping: () => void;
  onPickFiles: (files: File[]) => void;
  onSendVoice: (file: File, durationMs: number) => void;
  replyTo: MessageDTO | null;
  onCancelReply: () => void;
  disabled?: boolean;
  dark?: boolean;
}

function replySnippet(message: MessageDTO): string {
  if (message.attachment) return `📎 ${message.attachment.name}`;
  const text = message.content.trim();
  return text.length > 100 ? `${text.slice(0, 100)}…` : text || "Message";
}

function toArray(list: FileList | null): File[] {
  if (!list) return [];
  return Array.from(list);
}

export function ChatInput({
  onSend,
  onTyping,
  onPickFiles,
  onSendVoice,
  replyTo,
  onCancelReply,
  disabled = false,
  dark = false,
}: ChatInputProps) {
  const [text, setText] = useState("");
  const [attachOpen, setAttachOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const coarseRef = useRef(false);

  const recorder = useVoiceRecorder({
    onAutoStop: (result) => {
      onSendVoice(result.file, result.durationMs);
    },
  });

  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)");
    const small = window.matchMedia("(max-width: 639px)");
    const sync = () => {
      coarseRef.current = coarse.matches;
      setIsMobile(small.matches);
    };
    sync();
    coarse.addEventListener?.("change", sync);
    small.addEventListener?.("change", sync);
    return () => {
      coarse.removeEventListener?.("change", sync);
      small.removeEventListener?.("change", sync);
    };
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  const resetTextarea = () => {
    setText("");
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.focus();
    }
  };

  const submitText = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    resetTextarea();
  };

  const insertEmoji = (emoji: string) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    const next = (text.slice(0, start) + emoji + text.slice(end)).slice(0, MAX_MESSAGE_LENGTH);
    setText(next);
    setEmojiOpen(false);
    requestAnimationFrame(() => {
      const node = textareaRef.current;
      if (!node) return;
      node.focus();
      const pos = Math.min(next.length, start + emoji.length);
      node.setSelectionRange(pos, pos);
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape" && replyTo) {
      event.preventDefault();
      onCancelReply();
      return;
    }
    if (event.key === "Enter" && !event.shiftKey && !coarseRef.current) {
      event.preventDefault();
      if (event.nativeEvent.isComposing || event.keyCode === 229) {
        return;
      }
      submitText();
    }
  };

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = event.target.value;
    setText(next);
    if (next.trim()) onTyping();
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = toArray(event.clipboardData?.files);
    if (files.length > 0) {
      event.preventDefault();
      onPickFiles(files);
    }
  };

  const handleSendVoice = async () => {
    const result = await recorder.stopAndSend();
    if (result) onSendVoice(result.file, result.durationMs);
  };

  const handleAttachVoice = () => {
    if (recorder.supported) {
      void recorder.start();
    } else {
      audioInputRef.current?.click();
    }
  };

  const isRecording = recorder.status === "recording" || recorder.status === "requesting";
  const hasText = text.trim().length > 0;
  const showMic = !hasText && recorder.supported && !disabled;

  const emojiButton = (
    <button
      type="button"
      onClick={isMobile ? () => setEmojiOpen((open) => !open) : undefined}
      disabled={disabled || isRecording}
      aria-label="Insert emoji"
      aria-haspopup="dialog"
      aria-expanded={emojiOpen}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
    >
      <Smile className="h-5 w-5" aria-hidden="true" />
    </button>
  );

  const emojiPickerContent = (
    <EmojiPicker
      onPick={insertEmoji}
      dark={dark}
      height={280}
      width="100%"
    />
  );

  return (
    <div className="shrink-0 bg-gradient-to-t from-background via-background/95 to-transparent px-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2 sm:px-4">
      <div className="mx-auto w-full max-w-3xl">
        {replyTo && !isRecording && (
          <div className="mb-2 flex min-w-0 items-center gap-2.5 rounded-2xl border border-border/80 border-l-2 border-l-primary bg-card/95 px-3 py-1.5 text-xs shadow-sm backdrop-blur">
            <Reply className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <span className="font-semibold text-foreground">
                Replying to {replyTo.senderName}
              </span>
              <span className="ml-1.5 truncate text-muted-foreground">
                {replySnippet(replyTo)}
              </span>
            </div>
            <button
              type="button"
              onClick={onCancelReply}
              aria-label="Cancel reply"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {recorder.status === "error" && recorder.error && (
          <div
            role="alert"
            className="mb-2 flex min-w-0 flex-wrap items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive shadow-sm"
          >
            <span className="min-w-0 flex-1 font-medium">{recorder.error}</span>
            <button
              type="button"
              onClick={() => {
                recorder.cancel();
                audioInputRef.current?.click();
              }}
              className="min-h-8 shrink-0 rounded-lg border border-destructive/40 bg-card/70 px-2.5 font-semibold hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Choose audio file
            </button>
            <button
              type="button"
              onClick={() => recorder.cancel()}
              aria-label="Dismiss recording error"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div
          className={cn(
            "rounded-2xl border border-border/80 bg-card/95 p-1.5 shadow-elevated backdrop-blur-xl transition-all",
            !disabled && "focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10"
          )}
        >
          {isRecording ? (
            <div className="flex min-w-0 items-center gap-2">
              {recorder.status === "requesting" ? (
                <>
                  <div className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-xl px-3 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" aria-hidden="true" />
                    <span>Starting microphone…</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => recorder.cancel()}
                    className="inline-flex h-10 items-center justify-center rounded-xl border border-border px-3 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <VoiceRecorderBar
                  elapsedMs={recorder.elapsedMs}
                  onCancel={() => recorder.cancel()}
                  onSend={() => void handleSendVoice()}
                  maxMs={MAX_VOICE_DURATION_MS}
                />
              )}
            </div>
          ) : (
            <div className="flex min-w-0 items-end gap-0.5 sm:gap-1">
              <button
                type="button"
                onClick={() => setAttachOpen(true)}
                disabled={disabled}
                aria-label="Add attachment"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>

              {isMobile ? (
                <>
                  {emojiButton}
                  <Sheet open={emojiOpen} onOpenChange={setEmojiOpen}>
                    <SheetContent side="bottom" className="h-[48dvh]">
                      <SheetHeader>
                        <SheetTitle>Emoji</SheetTitle>
                        <SheetDescription className="sr-only">
                          Pick an emoji to insert into your message
                        </SheetDescription>
                      </SheetHeader>
                      <SheetBody className="p-2">{emojiPickerContent}</SheetBody>
                    </SheetContent>
                  </Sheet>
                </>
              ) : (
                <PopoverPrimitive.Root open={emojiOpen} onOpenChange={setEmojiOpen}>
                  <PopoverPrimitive.Trigger asChild>{emojiButton}</PopoverPrimitive.Trigger>
                  <PopoverPrimitive.Portal>
                    <PopoverPrimitive.Content
                      side="top"
                      align="start"
                      sideOffset={12}
                      className="z-50 w-[min(320px,90vw)] rounded-2xl border border-border/80 bg-popover p-2 text-popover-foreground shadow-elevated focus:outline-none"
                    >
                      {emojiPickerContent}
                    </PopoverPrimitive.Content>
                  </PopoverPrimitive.Portal>
                </PopoverPrimitive.Root>
              )}

              <textarea
                ref={textareaRef}
                rows={1}
                value={text}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                placeholder={disabled ? "Room expired" : "Type a message…"}
                aria-label="Message"
                maxLength={MAX_MESSAGE_LENGTH}
                disabled={disabled}
                enterKeyHint="send"
                autoComplete="off"
                className="min-h-10 max-h-32 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-base leading-6 text-foreground placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:max-h-40 sm:text-sm"
              />

              {showMic ? (
                <button
                  type="button"
                  onClick={() => void recorder.start()}
                  aria-label="Record voice message"
                  className="primary-gradient inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition-all hover:opacity-95 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <Mic className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={submitText}
                  disabled={!hasText || disabled}
                  aria-label="Send message"
                  className="primary-gradient inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition-all hover:opacity-95 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:bg-muted disabled:bg-none disabled:text-muted-foreground disabled:opacity-60 disabled:shadow-none"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>

        <AttachSheet
          open={attachOpen}
          onOpenChange={setAttachOpen}
          onPickFiles={onPickFiles}
          onPickCapture={onPickFiles}
          onVoiceHint={handleAttachVoice}
        />
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(event) => {
            onPickFiles(toArray(event.target.files));
            event.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
