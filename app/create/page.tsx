"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Loader2,
  Minus,
  Plus,
  Users,
  Zap,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EXPIRY_OPTIONS } from "@/lib/constants";
import { ApiClientError, apiFetch, jsonBody } from "@/lib/client/api";
import { saveRoomIdentity } from "@/lib/client/identity";
import { cn } from "@/lib/utils";

interface CreateResponse {
  code: string;
  userId: string;
  nickname: string;
  expiresAt: string;
  maxUsers: number;
}

const EXPIRY_ICONS: Record<number, typeof Clock> = {
  60: Zap,
  1440: Clock,
  10080: CalendarDays,
};

const USER_PRESETS = [2, 5, 10, 31];

export default function CreatePage() {
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [expiry, setExpiry] = useState<number>(1440);
  const [maxUsers, setMaxUsers] = useState(31);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const selectedExpiry = EXPIRY_OPTIONS.find((opt) => opt.value === expiry);

  const handleCreate = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");

    try {
      const trimmed = nickname.trim();
      const data = await apiFetch<CreateResponse>("/api/rooms/create", {
        method: "POST",
        ...jsonBody({
          ...(trimmed ? { nickname: trimmed } : {}),
          expiryMinutes: expiry,
          maxUsers,
        }),
      });

      saveRoomIdentity(data.code, {
        userId: data.userId,
        nickname: data.nickname,
        expiresAt: data.expiresAt,
      });
      router.replace(`/chat/${data.code}?share=1`);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to create room. Please try again."
      );
      setLoading(false);
    }
  };

  const adjustMaxUsers = (delta: number) => {
    setMaxUsers((prev) => Math.min(31, Math.max(2, prev + delta)));
  };

  return (
    <div className="relative flex min-h-dvh flex-col bg-background text-foreground">
      <div
        className="bg-hero-glow pointer-events-none fixed inset-0"
        aria-hidden="true"
      />
      <div
        className="bg-dot-pattern pointer-events-none fixed inset-0 opacity-60 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_30%,#000_30%,transparent_100%)]"
        aria-hidden="true"
      />

      <header className="safe-top relative z-10 mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border/70 bg-card/80 px-3 text-sm font-medium text-muted-foreground shadow-sm backdrop-blur transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Link>
        <Link
          href="/"
          className="hidden items-center gap-2 font-bold tracking-tight sm:inline-flex"
        >
          <BrandMark size="sm" />
          <span>TempChat</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-6 pt-1">
        <Card className="w-full max-w-md overflow-hidden rounded-3xl border-border/80 bg-card/95 shadow-elevated backdrop-blur">
          <div className="primary-gradient h-1 w-full" aria-hidden="true" />
          <CardHeader className="space-y-2.5 px-6 pb-2 pt-5 text-center sm:px-7">
            <div className="mx-auto">
              <BrandMark size="lg" className="shadow-glow" />
            </div>
            <div className="space-y-1">
              <CardTitle className="text-2xl tracking-tight">
                Create a Room
              </CardTitle>
              <CardDescription>
                Instant, private, and auto-expiring. No account needed.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="px-6 pb-6 pt-2 sm:px-7">
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="create-nickname"
                  className="text-sm font-semibold text-foreground"
                >
                  Your Name{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </label>
                <Input
                  id="create-nickname"
                  placeholder="Guest"
                  value={nickname}
                  onChange={(event) => setNickname(event.target.value)}
                  maxLength={50}
                  autoComplete="nickname"
                  className="h-12 text-base"
                  disabled={loading}
                />
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold text-foreground">
                  Room Duration
                </legend>
                <div className="grid grid-cols-3 gap-2">
                  {EXPIRY_OPTIONS.map((option) => {
                    const active = expiry === option.value;
                    const Icon = EXPIRY_ICONS[option.value] ?? Clock;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setExpiry(option.value)}
                        disabled={loading}
                        className={cn(
                          "group flex flex-col items-center rounded-2xl border p-3 text-center transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:p-3.5",
                          active
                            ? "border-primary bg-primary/10 text-primary shadow-sm ring-1 ring-primary/20"
                            : "border-border/80 bg-background/60 text-foreground hover:border-primary/40 hover:bg-accent/70"
                        )}
                      >
                        <Icon
                          className={cn(
                            "mb-1.5 h-4 w-4 transition-colors",
                            active
                              ? "text-primary"
                              : "text-muted-foreground group-hover:text-foreground"
                          )}
                          aria-hidden="true"
                        />
                        <span className="block text-xs font-bold sm:text-[13px]">
                          {option.label}
                        </span>
                        <span className="mt-0.5 hidden text-[10px] leading-snug text-muted-foreground sm:block">
                          {option.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    Max Participants
                  </span>
                  <div className="flex items-center gap-1" role="group" aria-label="Quick participant presets">
                    {USER_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setMaxUsers(preset)}
                        disabled={loading}
                        className={cn(
                          "rounded-lg px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          maxUsers === preset
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-border/80 bg-muted/45 p-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-11 w-11 shrink-0 rounded-xl bg-card"
                    onClick={() => adjustMaxUsers(-1)}
                    disabled={loading || maxUsers <= 2}
                    aria-label="Decrease max participants"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <div className="flex items-center justify-center gap-2">
                    <Users className="h-5 w-5 text-primary" aria-hidden="true" />
                    <span className="font-mono text-2xl font-bold tabular-nums text-foreground">
                      {maxUsers}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-11 w-11 shrink-0 rounded-xl bg-card"
                    onClick={() => adjustMaxUsers(1)}
                    disabled={loading || maxUsers >= 31}
                    aria-label="Increase max participants"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
                <p className="text-center text-xs text-muted-foreground">
                  {maxUsers - 1}{" "}
                  {maxUsers - 1 === 1 ? "friend can join" : "friends can join"}{" "}
                  you
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive"
                >
                  {error}
                </div>
              )}

              <Button
                type="submit"
                className="primary-gradient h-12 w-full border-0 text-base text-white shadow-glow hover:opacity-95"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2
                      className="mr-2 h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Creating…
                  </>
                ) : (
                  "Create Room"
                )}
              </Button>

              <div className="flex items-center justify-center gap-3 rounded-xl bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Expires in {selectedExpiry?.label.toLowerCase()}
                </span>
                <span className="text-border" aria-hidden="true">•</span>
                <span>Up to {maxUsers} people</span>
              </div>

              <p className="text-center text-xs text-muted-foreground">
                Already have a code?{" "}
                <Link
                  href="/join"
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Join a room
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
