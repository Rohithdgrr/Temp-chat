// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function mockMatchMedia(matches: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches,
      media: "(prefers-color-scheme: dark)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })
  );
}

describe("client settings", () => {
  beforeEach(() => {
    vi.resetModules();
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.style.colorScheme = "";
    mockMatchMedia(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defaults to light theme with sound and compact off", async () => {
    const { getSettings } = await import("@/lib/client/settings");
    expect(getSettings()).toEqual({ sound: false, compact: false, theme: "light" });
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("saves settings and applies explicit dark theme", async () => {
    const { saveSettings, getSettings } = await import("@/lib/client/settings");
    const next = saveSettings({ sound: true, compact: true, theme: "dark" });

    expect(next).toEqual({ sound: true, compact: true, theme: "dark" });
    expect(getSettings()).toEqual(next);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(JSON.parse(window.localStorage.getItem("tempchat:settings")!)).toEqual(
      next
    );
  });

  it("resolves system theme from prefers-color-scheme", async () => {
    mockMatchMedia(true);
    const { applyTheme, resolveTheme } = await import("@/lib/client/settings");
    expect(resolveTheme("system")).toBe("dark");
    applyTheme("system");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    applyTheme("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("ignores invalid stored values and falls back to defaults", async () => {
    window.localStorage.setItem(
      "tempchat:settings",
      JSON.stringify({ theme: "neon", sound: "yes", compact: true })
    );
    const { getSettings } = await import("@/lib/client/settings");
    expect(getSettings()).toEqual({ sound: false, compact: true, theme: "light" });
  });
});
