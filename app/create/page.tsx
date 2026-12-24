"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  Loader2,
  MessageSquare,
  Minus,
  Plus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EXPIRY_OPTIONS } from "@/lib/constants";
import { ApiClientError, apiFetch, jsonBody } from "@/lib/client/api";
import { saveRoomIdentity } from "@/lib/client/identity";

interface CreateResponse {
  code: string;
  userId: string;
  nickname: string;
  expiresAt: string;
  maxUsers: number;
}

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
    <div className="flex min-h-dvh items-center justify-center bg-background p-4 text-foreground">
      <Card className="w-full max-w-md rounded-2xl shadow-lg">
        <CardHeader className="space-y-2 p-4 pb-2 sm:p-6 sm:pb-2">
          <Link
            href="/"
            className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </Link>
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <MessageSquare className="h-7 w-7" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl">Create a Room</CardTitle>
          </div>
        </CardHeader>

        <CardContent className="p-4 pt-4 sm:p-6 sm:pt-4">
          <form onSubmit={handleCreate} className="space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="create-nickname"
                className="text-sm font-medium"
              >
                Your Name (optional)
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
              <legend className="text-sm font-medium">Room Duration</legend>
              <div className="grid grid-cols-3 gap-2">
                {EXPIRY_OPTIONS.map((option) => {
                  const active = expiry === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setExpiry(option.value)}
                      disabled={loading}
                      className={`rounded-xl border-2 p-2.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 sm:p-4 ${
                        active
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-background hover:border-primary/40 hover:bg-accent"
                      }`}
                    >
                      <span className="block text-xs font-semibold sm:text-sm">
                        {option.label}
                      </span>
                      <span className="mt-1 hidden text-[11px] leading-snug text-muted-foreground sm:block">
                        {option.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="space-y-2">
              <span className="text-sm font-medium">Max Participants</span>
              <div className="flex items-center justify-center gap-4 rounded-xl bg-muted/60 p-3">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 shrink-0"
                  onClick={() => adjustMaxUsers(-1)}
                  disabled={loading || maxUsers <= 2}
                  aria-label="Decrease max participants"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </Button>
                <div className="flex min-w-16 items-center justify-center gap-2">
                  <Users className="h-5 w-5 text-primary" aria-hidden="true" />
                  <span className="text-2xl font-bold tabular-nums text-primary">
                    {maxUsers}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 shrink-0"
                  onClick={() => adjustMaxUsers(1)}
                  disabled={loading || maxUsers >= 31}
                  aria-label="Increase max participants"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                {maxUsers - 1} {maxUsers - 1 === 1 ? "friend can join" : "friends can join"} you
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </div>
            )}

            <Button
              type="submit"
              className="h-12 w-full text-base"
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

            <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" aria-hidden="true" />
              <span>
                Room will expire in {selectedExpiry?.label.toLowerCase()}
              </span>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
