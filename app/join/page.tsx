"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  LogIn,
  MessageSquare,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiClientError, apiFetch, jsonBody } from "@/lib/client/api";
import {
  getRoomIdentity,
  saveRoomIdentity,
  type RoomIdentity,
} from "@/lib/client/identity";
import { formatCode, isValidCode, normalizeCode } from "@/lib/code-generator";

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
    <div className="flex min-h-dvh items-center justify-center bg-background p-4 text-foreground">
      <Card className="w-full max-w-md rounded-2xl shadow-lg">
        <CardHeader className="space-y-2 p-4 pb-2 sm:p-6 sm:pb-2">
          <Link
            href="/"
            className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-lg text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </Link>
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <MessageSquare className="h-7 w-7" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl">Join a Room</CardTitle>
          </div>
        </CardHeader>

        <CardContent className="p-4 pt-4 sm:p-6 sm:pt-4">
          <form onSubmit={handleJoin} className="space-y-5">
            <div className="space-y-2">
              <span className="block text-sm font-medium">Room Code</span>
              <div
                className={`mx-auto grid w-full max-w-xs grid-cols-6 gap-1.5 sm:gap-2 ${
                  shake ? "motion-safe:animate-pulse" : ""
                }`}
                onPaste={handlePaste}
              >
                {code.map((char, index) => (
                  <Input
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    value={char}
                    onChange={(event) =>
                      handleCodeChange(index, event.target.value)
                    }
                    onKeyDown={(event) => handleKeyDown(index, event)}
                    onFocus={(event) => event.target.select()}
                    className={`h-14 w-full min-w-0 rounded-xl px-0 text-center font-mono text-xl font-bold uppercase transition-colors focus-visible:ring-2 ${
                      shake
                        ? "border-destructive ring-2 ring-destructive/30"
                        : char
                          ? "border-primary/60 bg-primary/5"
                          : ""
                    }`}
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
                ))}
              </div>
              <p className="text-center text-xs text-muted-foreground">
                Type or paste the 6-character code
              </p>
            </div>

            {showContinue && existingIdentity ? (
              <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
                <div className="flex items-start gap-2.5">
                  <UserCheck
                    className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">
                      You&apos;re already in {formatCode(fullCode)}
                    </p>
                    <p className="mt-0.5 break-words text-muted-foreground">
                      Continue as{" "}
                      <span className="font-medium text-foreground">
                        {existingIdentity.nickname}
                      </span>
                    </p>
                  </div>
                </div>
                <Button
                  type="submit"
                  className="h-12 w-full text-base"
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
                  className="min-h-11 w-full rounded-lg text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                    className="min-h-11 w-full rounded-lg text-left text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Continue as {existingIdentity.nickname} instead
                  </button>
                )}

                {error && (
                  <div
                    id="join-error"
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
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
                    className="text-sm font-medium"
                  >
                    Your Name (optional)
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
                  className="h-12 w-full text-base"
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
          </form>
        </CardContent>
      </Card>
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
