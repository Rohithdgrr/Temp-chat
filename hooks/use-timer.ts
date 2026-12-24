"use client";

import { useState, useEffect } from "react";

function computeTimeLeft(expiresAt: Date | null | undefined): number {
  if (!expiresAt) return 0;
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (!Number.isFinite(diff)) return 0;
  return Math.max(0, Math.floor(diff / 1000));
}

export function useTimer(expiresAt: Date | null | undefined) {
  const [timeLeft, setTimeLeft] = useState<number>(() => computeTimeLeft(expiresAt));
  const expiresMs = expiresAt ? new Date(expiresAt).getTime() : null;

  useEffect(() => {
    if (expiresMs === null) {
      setTimeLeft(0);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
      setTimeLeft(diff);
      return diff;
    };
    update();
    const interval = setInterval(() => {
      if (update() <= 0) clearInterval(interval);
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresMs]);

  return {
    timeLeft,
    isExpired: expiresMs !== null && Number.isFinite(expiresMs) && timeLeft <= 0,
    isExpiringSoon: timeLeft > 0 && timeLeft < 300,
  };
}
