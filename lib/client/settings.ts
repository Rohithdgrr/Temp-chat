"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "tempchat:settings";

export type ThemePreference = "light" | "dark" | "system";

export interface AppSettings {
  sound: boolean;
  compact: boolean;
  theme: ThemePreference;
}

const DEFAULT_SETTINGS: AppSettings = {
  sound: false,
  compact: false,
  theme: "light",
};

let current: AppSettings = DEFAULT_SETTINGS;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function normalize(input: Partial<AppSettings> | null | undefined): AppSettings {
  const theme: ThemePreference =
    input?.theme === "dark" || input?.theme === "system" || input?.theme === "light"
      ? input.theme
      : "light";
  return {
    sound: typeof input?.sound === "boolean" ? input.sound : DEFAULT_SETTINGS.sound,
    compact: typeof input?.compact === "boolean" ? input.compact : DEFAULT_SETTINGS.compact,
    theme,
  };
}

function readFromStorage(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return normalize(JSON.parse(raw) as Partial<AppSettings>);
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function ensureHydrated(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  if (!hydrated) {
    current = readFromStorage();
    hydrated = true;
  }
  return current;
}

export function systemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

export function resolveTheme(theme: ThemePreference): "light" | "dark" {
  if (theme === "system") return systemPrefersDark() ? "dark" : "light";
  return theme;
}

export function applyTheme(theme: ThemePreference = current.theme): void {
  if (typeof document === "undefined") return;
  const resolved = resolveTheme(theme);
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
}

export function getSettings(): AppSettings {
  return ensureHydrated();
}

export function saveSettings(patch: Partial<AppSettings>): AppSettings {
  const base = ensureHydrated();
  current = normalize({ ...base, ...patch });
  hydrated = true;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // storage unavailable - keep in memory
    }
  }
  applyTheme(current.theme);
  emit();
  return current;
}

export function toggleSettings(patch: Partial<AppSettings>): AppSettings {
  return saveSettings(patch);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        current = readFromStorage();
        hydrated = true;
        applyTheme(current.theme);
        emit();
      }
    };
    const onSchemeChange = () => {
      if (current.theme === "system") applyTheme("system");
    };
    window.addEventListener("storage", onStorage);
    const mq = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    mq?.addEventListener?.("change", onSchemeChange);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
      mq?.removeEventListener?.("change", onSchemeChange);
    };
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useSettings(): AppSettings {
  return useSyncExternalStore(subscribe, getSettings, () => DEFAULT_SETTINGS);
}
