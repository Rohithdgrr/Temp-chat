"use client";

import { useState, useEffect } from "react";
import { applyTheme, useSettings } from "@/lib/client/settings";

export function ThemeSync() {
  const settings = useSettings();
  const [, setReady] = useState(false);

  useEffect(() => {
    applyTheme(settings.theme);
    setReady(true);
  }, [settings.theme]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(settings.theme);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [settings.theme]);

  return null;
}
