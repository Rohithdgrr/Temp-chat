"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Loader2, LogIn } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiClientError, apiFetch, jsonBody } from "@/lib/client/api";
import { saveRoomIdentity, type RoomIdentity } from "@/lib/client/identity";
import { formatCode, normalizeCode } from "@/lib/code-generator";

interface JoinResponse {
  code: string;
  userId: string;
  nickname: string;
  expiresAt: string;
  maxUsers: number;
}

export interface JoinGateProps {
  roomCode: string;
  expiresAt?: string;
  onJoined: (identity: RoomIdentity) => void;
}

function formatExpiry(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function JoinGate({ roomCode, expiresAt, onJoined }: JoinGateProps) {
  const router = useRouter();
  const code = normalizeCode(roomCode);
  const [nickname, setNickname] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const expiryLabel = formatExpiry(expiresAt);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    const name = nickname.trim() || "Guest";
    if (name.length > 50) {
      setError("Name must be 50 characters or fewer.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const result = await apiFetch<JoinResponse>("/api/rooms/join", {
        method: "POST",
        ...jsonBody({ code, nickname: name }),
      });
      const identity: RoomIdentity = {
        userId: result.userId,
        nickname: result.nickname,
        expiresAt: result.expiresAt,
      };
      saveRoomIdentity(code, identity);
      onJoined(identity);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 410) {
          router.replace(`/ended?code=${encodeURIComponent(code)}`);
          setError("This room has expired.");
        } else if (err.status === 403) {
          setError(err.message || "This room is full.");
        } else if (err.status === 404) {
          setError("Room not found. Check the code and try again.");
        } else {
          setError(err.message || "Could not join the room. Please try again.");
        }
      } else {
        setError("Could not join the room. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-app items-center justify-center bg-background p-4 text-foreground">
      <div
        className="bg-hero-glow pointer-events-none fixed inset-0"
        aria-hidden="true"
      />
      <div
        className="bg-dot-pattern pointer-events-none fixed inset-0 opacity-60 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_30%,#000_30%,transparent_100%)]"
        aria-hidden="true"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 max-h-[calc(var(--app-height,100dvh)-2rem)] w-full max-w-sm overflow-y-auto rounded-3xl border border-border/80 bg-card/95 text-card-foreground shadow-elevated backdrop-blur"
        aria-labelledby="join-gate-title"
      >
        <div className="primary-gradient h-1 w-full" aria-hidden="true" />
        <div className="p-6 sm:p-7">
          <div className="mb-5 flex flex-col items-center text-center">
            <BrandMark size="lg" className="mb-3.5 shadow-glow" />
            <h1 id="join-gate-title" className="text-xl font-bold tracking-tight">
              Join this room
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Pick a display name so others know who is talking.
            </p>
            <div className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-border/80 bg-muted/60 px-3.5 py-1 font-mono text-sm font-bold tracking-widest">
              {formatCode(code)}
            </div>
            {expiryLabel && (
              <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3 w-3" aria-hidden="true" />
                Expires {expiryLabel}
              </p>
            )}
          </div>

          <label
            htmlFor="join-gate-nickname"
            className="mb-1.5 block text-sm font-semibold"
          >
            Your name
          </label>
          <Input
            ref={inputRef}
            id="join-gate-nickname"
            name="nickname"
            value={nickname}
            onChange={(event) => {
              setNickname(event.target.value);
              if (error) setError(null);
            }}
            placeholder="Guest"
            maxLength={50}
            autoComplete="nickname"
            enterKeyHint="go"
            className="h-12 text-base"
            disabled={submitting}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "join-gate-error" : undefined}
          />

          {error && (
            <p
              id="join-gate-error"
              role="alert"
              className="mt-3 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          )}

          <Button
            type="submit"
            className="primary-gradient mt-5 h-12 w-full border-0 text-base text-white shadow-glow hover:opacity-95"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                Joining…
              </>
            ) : (
              <>
                <LogIn className="mr-2 h-4 w-4" aria-hidden="true" />
                Join room
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
