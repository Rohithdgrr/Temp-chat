"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { MessageDTO } from "@/types/message";

interface StickyScrollArgs {
  messages: MessageDTO[];
  currentUserId: string | null;
}

interface StickyScrollResult {
  containerRef: React.RefObject<HTMLDivElement>;
  isAtBottom: boolean;
  unreadCount: number;
  scrollToBottom: (behavior?: ScrollBehavior) => void;
  handleScroll: () => void;
}

const BOTTOM_THRESHOLD = 80;

export function useStickyScroll({ messages, currentUserId }: StickyScrollArgs): StickyScrollResult {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const atBottomRef = useRef(true);
  const prevLastIdRef = useRef<string | null>(null);
  const prevFirstIdRef = useRef<string | null>(null);
  const prevCountRef = useRef(0);
  const prevScrollHeightRef = useRef(0);
  const prevScrollTopRef = useRef(0);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = containerRef.current;
    if (!el) return;
    if (typeof el.scrollTo === "function") {
      el.scrollTo({ top: el.scrollHeight, behavior });
    } else {
      el.scrollTop = el.scrollHeight;
    }
    atBottomRef.current = true;
    setIsAtBottom(true);
    setUnreadCount(0);
  }, []);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < BOTTOM_THRESHOLD;
    atBottomRef.current = atBottom;
    setIsAtBottom(atBottom);
    if (atBottom) setUnreadCount(0);
  }, []);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const first = messages[0] ?? null;
    const last = messages[messages.length - 1] ?? null;
    const firstId = first?.id ?? null;
    const lastId = last?.id ?? null;
    const prevCount = prevCountRef.current;

    // First render: jump to the newest message without animation.
    if (prevLastIdRef.current === null && prevFirstIdRef.current === null) {
      el.scrollTop = el.scrollHeight;
      prevFirstIdRef.current = firstId;
      prevLastIdRef.current = lastId;
      prevCountRef.current = messages.length;
      prevScrollHeightRef.current = el.scrollHeight;
      prevScrollTopRef.current = el.scrollTop;
      return;
    }

    const prepended =
      firstId !== prevFirstIdRef.current &&
      messages.length > prevCount &&
      prevCount > 0 &&
      lastId === prevLastIdRef.current;

    if (prepended) {
      const delta = el.scrollHeight - prevScrollHeightRef.current;
      el.scrollTop = prevScrollTopRef.current + delta;
      prevFirstIdRef.current = firstId;
      prevLastIdRef.current = lastId;
      prevCountRef.current = messages.length;
      prevScrollHeightRef.current = el.scrollHeight;
      prevScrollTopRef.current = el.scrollTop;
      return;
    }

    if (lastId !== prevLastIdRef.current && last) {
      const isOwn = !!currentUserId && last.userId === currentUserId;
      if (isOwn || atBottomRef.current) {
        el.scrollTop = el.scrollHeight;
        atBottomRef.current = true;
        setIsAtBottom(true);
        setUnreadCount(0);
      } else {
        const added = Math.max(1, messages.length - prevCount);
        setUnreadCount((count) => count + added);
      }
    }

    prevFirstIdRef.current = firstId;
    prevLastIdRef.current = lastId;
    prevCountRef.current = messages.length;
    prevScrollHeightRef.current = el.scrollHeight;
    prevScrollTopRef.current = el.scrollTop;
  }, [messages, currentUserId]);

  // Keep saved scroll metrics up to date when the user scrolls manually.
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onScroll = () => {
      prevScrollHeightRef.current = el.scrollHeight;
      prevScrollTopRef.current = el.scrollTop;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  return { containerRef, isAtBottom, unreadCount, scrollToBottom, handleScroll };
}
