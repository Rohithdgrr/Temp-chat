"use client";

import { Fragment, Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  LogIn,
  UserCheck,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiClientError, apiFetch, jsonBody } from "@/lib/client/api";
import {
  getRoomIdentity,
  saveRoomIdentity,
  type RoomIdentity,
} from "@/lib/client/identity";
import { formatCode, isValidCode, normalizeCode } from "@/lib/code-generator";
import { cn } from "@/lib/utils";

interface JoinResponse {
  code: string;
  userId: string;
  nickname: string;
  expiresAt: string;
  maxUsers: number;
}

const EMPTY_CODE = ["", "", "", "", "", ""];

function JoinContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [code, setCode] = useState<string[]>(EMPTY_CODE);
  const [nickname, setNickname] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);
  const [existingIdentity, setExistingIdentity] = useState<RoomIdentity | null>(
    null
  );
  const [joinAsNew, setJoinAsNew] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const shakeTimer = useRef<number | null>(null);
  const prefilledRef = useRef(false);

  const fullCode = code.join("");

  useEffect(() => {
    if (prefilledRef.current) return;
    const codeParam = searchParams.get("code");
    if (!codeParam) return;
    prefilledRef.current = true;
    const normalized = normalizeCode(codeParam);
    if (!normalized) return;
    const next = EMPTY_CODE.map((_, index) => normalized[index] ?? "");
    setCode(next);
    const focusIndex = Math.min(normalized.length, 5);
    requestAnimationFrame(() => {
      inputRefs.current[focusIndex]?.focus();
    });
  }, [searchParams]);

  useEffect(() => {
    if (fullCode.length !== 6 || !isValidCode(fullCode)) {
      setExistingIdentity(null);
      setJoinAsNew(false);
      return;
    }
    setExistingIdentity(getRoomIdentity(fullCode));
    setJoinAsNew(false);
  }, [fullCode]);

  useEffect(() => {
    if (fullCode.length === 6 && isValidCode(fullCode)) {
      router.prefetch(`/chat/${fullCode}`);
    }
  }, [fullCode, router]);

  useEffect(() => {
    return () => {
      if (shakeTimer.current !== null) {
        window.clearTimeout(shakeTimer.current);
      }
    };
  }, []);

  const triggerShake = () => {
    setShake(true);
    if (shakeTimer.current !== null) {
      window.clearTimeout(shakeTimer.current);
    }
    shakeTimer.current = window.setTimeout(() => {
      setShake(false);
      shakeTimer.current = null;
    }, 500);
  };

  const focusIndex = (index: number) => {
    const target = inputRefs.current[Math.max(0, Math.min(5, index))];
    target?.focus();
    target?.select();
  };

  const handleCodeChange = (index: number, raw: string) => {
    const cleaned = normalizeCode(raw);
    const next = [...code];
    if (!cleaned) {
      next[index] = "";
      setCode(next);
      setError("");
      return;
    }
    const chars = cleaned.slice(0, 6 - index).split("");
    chars.forEach((char, offset) => {
      next[index + offset] = char;
    });
    setCode(next);
    setError("");
    const nextIndex = index + chars.length;
    if (nextIndex < 6) {
      focusIndex(nextIndex);
    } else {
      inputRefs.current[5]?.focus();
    }
  };

  const handleKeyDown = (
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key === "Backspace" && !code[index] && index > 0) {
      event.preventDefault();
      focusIndex(index - 1);
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      focusIndex(index - 1);
    } else if (event.key === "ArrowRight" && index < 5) {
      event.preventDefault();
      focusIndex(index + 1);
    }
  };

  const handlePaste = (event: React.ClipboardEvent) => {
    const pasted = normalizeCode(
      event.clipboardData?.getData("text") ?? ""
    ).slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    const next = EMPTY_CODE.map((_, index) => pasted[index] ?? "");
    setCode(next);
    setError("");
    focusIndex(Math.min(pasted.length, 5));
  };

  const handleJoin = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (loading) return;

    if (existingIdentity && !joinAsNew && isValidCode(fullCode)) {
      router.replace(`/chat/${fullCode}`);
      return;
    }

    if (fullCode.length !== 6 || !isValidCode(fullCode)) {
      setError("Please enter the complete 6-character code");
      triggerShake();
      return;
    }

    setLoading(true);
    setError("");

    try {
      const trimmed = nickname.trim();
      const data = await apiFetch<JoinResponse>("/api/rooms/join", {
        method: "POST",
        ...jsonBody({
          code: fullCode,
          ...(trimmed ? { nickname: trimmed } : {}),
        }),
      });
      const roomCode = data.code || fullCode;
      saveRoomIdentity(roomCode, {
        userId: data.userId,
        nickname: data.nickname,
        expiresAt: data.expiresAt,
      });
      router.replace(`/chat/${roomCode}`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 410) {
          setError("This room has expired.");
        } else if (err.status === 403) {
          setError(err.message || "This room is full.");
        } else if (err.status === 404) {
          setError("Room not found. Check the code and try again.");
        } else {
          setError(err.message || "Failed to join room. Please try again.");
        }
      } else {
        setError("Failed to join room. Please try again.");
      }
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const isComplete = fullCode.length === 6 && isValidCode(fullCode);
  const showContinue = Boolean(existingIdentity && !joinAsNew && isComplete);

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

      <header className="safe-top relative z-10 mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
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

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-2">
        <Card className="w-full max-w-md overflow-hidden rounded-3xl border-border/80 bg-card/95 shadow-elevated backdrop-blur">
          <div className="primary-gradient h-1 w-full" aria-hidden="true" />
          <CardHeader className="space-y-3 px-6 pb-3 pt-7 text-center sm:px-7">
            <div className="mx-auto">
              <BrandMark size="lg" className="shadow-glow" />
            </div>
            <div className="space-y-1">
              <CardTitle className="text-2xl tracking-tight">
                Join a Room
              </CardTitle>
              <CardDescription>
                Enter the 6-character code shared with you.
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="px-6 pb-7 pt-3 sm:px-7">
            <form onSubmit={handleJoin} className="space-y-5">
              <div className="space-y-2.5">
                <span className="block text-center text-sm font-semibold text-foreground">
                  Room Code
                </span>
                <div
                  className={cn(
                    "mx-auto flex w-full items-center justify-center gap-1.5 sm:gap-2",
                    shake && "motion-safe:animate-shake"
                  )}
                  onPaste={handlePaste}
                >
                  {code.map((char, index) => (
                    <Fragment key={index}>
                      {index === 3 && (
                        <span
                          className="select-none px-0.5 font-mono text-lg font-bold text-muted-foreground/60"
                          aria-hidden="true"
                        >
                          –
                        </span>
                      )}
                      <Input
                        ref={(el) => {
                          inputRefs.current[index] = el;
                        }}
                        value={char}
                        onChange={(event) =>
                          handleCodeChange(index, event.target.value)
                        }
                        onKeyDown={(event) => handleKeyDown(index, event)}
                        onFocus={(event) => event.target.select()}
                        className={cn(
                          "h-14 w-11 min-w-0 rounded-xl px-0 text-center font-mono text-xl font-bold uppercase shadow-sm transition-all sm:h-[60px] sm:w-12 sm:text-2xl",
                          shake
                            ? "border-destructive ring-2 ring-destructive/25"
                            : char
                              ? "border-primary/60 bg-primary/5 text-primary"
                              : "bg-background/70"
                        )}
                        inputMode="text"
                        autoCapitalize="characters"
                        autoCorrect="off"
                        spellCheck={false}
                        maxLength={6}
                        autoComplete="off"
                        disabled={loading || showContinue}
                        aria-label={`Room code character ${index + 1}`}
                        aria-invalid={shake || undefined}
                      />
                    </Fragment>
                  ))}
                </div>
                <p className="text-center text-xs text-muted-foreground">
                  Tip: paste the full code directly into any box
                </p>
              </div>

              {showContinue && existingIdentity ? (
                <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary/5 p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                      <UserCheck className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 text-sm">
                      <p className="font-semibold text-foreground">
                        You&apos;re already in{" "}
                        <span className="font-mono">
                          {formatCode(fullCode)}
                        </span>
                      </p>
                      <p className="mt-0.5 break-words text-muted-foreground">
                        Continue as{" "}
                        <span className="font-semibold text-foreground">
                          {existingIdentity.nickname}
                        </span>
                      </p>
                    </div>
                  </div>
                  <Button
                    type="submit"
                    className="primary-gradient h-12 w-full border-0 text-base text-white shadow-glow hover:opacity-95"
                    disabled={loading}
                  >
                    Continue as {existingIdentity.nickname}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setJoinAsNew(true);
                      setError("");
                      requestAnimationFrame(() => inputRefs.current[5]?.focus());
                    }}
                    className="min-h-10 w-full rounded-lg text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Join as a different guest
                  </button>
                </div>
              ) : (
                <>
                  {existingIdentity && (
                    <button
                      type="button"
                      onClick={() => {
                        setJoinAsNew(false);
                        setError("");
                      }}
                      className="min-h-10 w-full rounded-xl bg-primary/5 px-3 text-left text-xs font-semibold text-primary underline-offset-4 transition-colors hover:bg-primary/10 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Continue as {existingIdentity.nickname} instead
                    </button>
                  )}

                  {error && (
                    <div
                      id="join-error"
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 break-words">{error}</span>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label
                      htmlFor="join-nickname"
                      className="text-sm font-semibold text-foreground"
                    >
                      Your Name{" "}
                      <span className="font-normal text-muted-foreground">
                        (optional)
                      </span>
                    </label>
                    <Input
                      id="join-nickname"
                      placeholder="Guest"
                      value={nickname}
                      onChange={(event) => setNickname(event.target.value)}
                      maxLength={50}
                      autoComplete="nickname"
                      enterKeyHint="go"
                      className="h-12 text-base"
                      disabled={loading}
                    />
                  </div>

                  <Button
                    type="submit"
                    className="primary-gradient h-12 w-full border-0 text-base text-white shadow-glow hover:opacity-95 disabled:opacity-50 disabled:shadow-none"
                    disabled={loading || !isComplete}
                  >
                    {loading ? (
                      <>
                        <Loader2
                          className="mr-2 h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        Joining…
                      </>
                    ) : (
                      <>
                        <LogIn className="mr-2 h-4 w-4" aria-hidden="true" />
                        Join Room
                      </>
                    )}
                  </Button>

                  {!isComplete && fullCode.length > 0 && (
                    <p className="text-center text-xs text-muted-foreground">
                      Enter {6 - fullCode.length} more character
                      {6 - fullCode.length === 1 ? "" : "s"}
                    </p>
                  )}
                </>
              )}

              <p className="text-center text-xs text-muted-foreground">
                Need a new room instead?{" "}
                <Link
                  href="/create"
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Create one
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default function JoinPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-background">
          <Loader2
            className="h-8 w-8 animate-spin text-primary"
            aria-label="Loading"
          />
        </div>
      }
    >
      <JoinContent />
    </Suspense>
  );
}
