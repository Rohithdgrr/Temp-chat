"use client";

import Link from "next/link";
import { HelpCircle, MessageSquare, Monitor, Moon, Sun, Volume2 } from "lucide-react";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { playBeep } from "@/lib/client/sound";
import type { AppSettings, ThemePreference } from "@/lib/client/settings";
import { formatCode } from "@/lib/code-generator";
import { cn } from "@/lib/utils";

export interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
  roomCode: string;
  expiresAt: string;
}

function ToggleRow({
  id,
  label,
  description,
  icon,
  checked,
  onToggle,
}: {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-sm font-medium">
          {icon}
          <span id={`${id}-label`}>{label}</span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        onClick={onToggle}
        className={cn(
          "relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          checked
            ? "border-primary bg-primary"
            : "border-border bg-muted"
        )}
      >
        <span
          className={cn(
            "inline-block h-6 w-6 rounded-full bg-background shadow transition-transform",
            checked ? "translate-x-7" : "translate-x-1"
          )}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}

const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
}[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

function formatExpiry(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function SettingsPanel({
  open,
  onClose,
  settings,
  onChange,
  roomCode,
  expiresAt,
}: SettingsPanelProps) {
  return (
    <Sheet open={open} onOpenChange={(next) => (!next ? onClose() : undefined)}>
      <SheetContent side="auto">
        <SheetHeader>
          <SheetTitle>Settings</SheetTitle>
          <SheetDescription>Preferences are saved on this device.</SheetDescription>
        </SheetHeader>
        <SheetBody className="space-y-4">
          <section className="space-y-2" aria-labelledby="settings-theme-label">
            <h2 id="settings-theme-label" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Theme
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = settings.theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ theme: option.value })}
                    className={cn(
                      "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </section>

          <ToggleRow
            id="setting-sound"
            label="Sound effects"
            description="Play a soft beep for new messages."
            icon={<Volume2 className="h-4 w-4 text-primary" aria-hidden="true" />}
            checked={settings.sound}
            onToggle={() => {
              const next = !settings.sound;
              onChange({ sound: next });
              if (next) playBeep();
            }}
          />

          <ToggleRow
            id="setting-compact"
            label="Compact mode"
            description="Tighter spacing between messages."
            icon={<MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />}
            checked={settings.compact}
            onToggle={() => onChange({ compact: !settings.compact })}
          />

          {settings.sound && (
            <button
              type="button"
              onClick={() => playBeep()}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border bg-background px-3 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Play test sound
            </button>
          )}

          <section
            className="rounded-xl border border-border bg-background p-3 text-xs text-muted-foreground"
            aria-labelledby="settings-room-label"
          >
            <h2 id="settings-room-label" className="mb-2 text-xs font-semibold uppercase tracking-wide">
              Room info
            </h2>
            <dl className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <dt>Code</dt>
                <dd className="font-mono font-semibold text-foreground">{formatCode(roomCode)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt>Expires</dt>
                <dd className="text-right text-foreground">{formatExpiry(expiresAt)}</dd>
              </div>
            </dl>
          </section>

          <Link
            href="/help"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-medium text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            Help &amp; FAQ
          </Link>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
