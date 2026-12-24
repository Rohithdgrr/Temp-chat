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
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-background/70 p-3.5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          {icon}
        </span>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-foreground">
            <span id={`${id}-label`}>{label}</span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        onClick={onToggle}
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          checked
            ? "border-primary bg-primary"
            : "border-border bg-muted"
        )}
      >
        <span
          className={cn(
            "inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
            checked ? "translate-x-6" : "translate-x-1"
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
          <section className="space-y-2.5" aria-labelledby="settings-theme-label">
            <h2
              id="settings-theme-label"
              className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
            >
              Appearance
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
                      "flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-2xl border text-xs font-semibold transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "border-primary bg-primary/10 text-primary ring-1 ring-primary/20"
                        : "border-border/80 bg-background/70 text-muted-foreground hover:bg-accent hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Chat
            </h2>
            <ToggleRow
              id="setting-sound"
              label="Sound effects"
              description="Play a soft beep for new messages."
              icon={<Volume2 className="h-4 w-4" aria-hidden="true" />}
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
              icon={<MessageSquare className="h-4 w-4" aria-hidden="true" />}
              checked={settings.compact}
              onToggle={() => onChange({ compact: !settings.compact })}
            />

            {settings.sound && (
              <button
                type="button"
                onClick={() => playBeep()}
                className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-border/80 bg-background/70 px-3 text-xs font-semibold transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Play test sound
              </button>
            )}
          </section>

          <section
            className="rounded-2xl border border-border/80 bg-muted/40 p-4 text-xs text-muted-foreground"
            aria-labelledby="settings-room-label"
          >
            <h2
              id="settings-room-label"
              className="mb-2.5 text-xs font-bold uppercase tracking-wider"
            >
              Room info
            </h2>
            <dl className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <dt>Code</dt>
                <dd className="rounded-lg bg-card px-2 py-0.5 font-mono font-bold tracking-wider text-foreground shadow-sm">
                  {formatCode(roomCode)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt>Expires</dt>
                <dd className="text-right font-medium text-foreground">
                  {formatExpiry(expiresAt)}
                </dd>
              </div>
            </dl>
          </section>

          <Link
            href="/help"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border/80 bg-background/70 px-3 text-sm font-semibold text-primary transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            Help &amp; FAQ
          </Link>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
