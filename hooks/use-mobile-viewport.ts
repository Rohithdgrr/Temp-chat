"use client";

import { useEffect } from "react";

/**
 * Keeps the chat shell sized to the visual viewport so the mobile keyboard
 * shrinks the message list instead of hiding the composer.
 */
export function useMobileViewport(): void {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const root = document.documentElement;
    const vv = window.visualViewport;
    let raf = 0;

    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const height = vv ? vv.height : window.innerHeight;
        if (height > 0) {
          root.style.setProperty("--app-height", `${Math.round(height)}px`);
        }
      });
    };

    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);

    return () => {
      cancelAnimationFrame(raf);
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      root.style.removeProperty("--app-height");
    };
  }, []);
}
