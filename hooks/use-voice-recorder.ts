"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_VOICE_DURATION_MS } from "@/lib/constants";

export type VoiceRecorderStatus = "idle" | "requesting" | "recording" | "error";

export interface RecordedVoice {
  file: File;
  durationMs: number;
  mimeType: string;
}

export interface UseVoiceRecorderOptions {
  onAutoStop?: (result: RecordedVoice) => void;
}

export interface VoiceRecorderState {
  status: VoiceRecorderStatus;
  elapsedMs: number;
  error: string | null;
  supported: boolean;
  start: () => Promise<void>;
  stopAndSend: () => Promise<RecordedVoice | null>;
  cancel: () => void;
}

const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];

export function pickRecorderMime(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const candidate of MIME_CANDIDATES) {
    try {
      if (MediaRecorder.isTypeSupported(candidate)) return candidate;
    } catch {
      // continue trying candidates
    }
  }
  return null;
}

export function extensionForMime(mime: string): string {
  const normalized = mime.toLowerCase();
  if (normalized.includes("mp4")) return "m4a";
  if (normalized.includes("ogg")) return "ogg";
  if (normalized.includes("webm")) return "webm";
  return "webm";
}

function recorderErrorMessage(error: unknown): string {
  const name = (error as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Microphone access was denied. Allow microphone access or choose an audio file instead.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No microphone was found. Choose an audio file instead.";
  }
  return "Could not start recording. Choose an audio file instead.";
}

export function useVoiceRecorder(
  options: UseVoiceRecorderOptions = {}
): VoiceRecorderState {
  const [status, setStatus] = useState<VoiceRecorderStatus>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);

  const onAutoStopRef = useRef(options.onAutoStop);
  onAutoStopRef.current = options.onAutoStop;

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startAtRef = useRef(0);
  const elapsedRef = useRef(0);
  const discardRef = useRef(false);
  const pendingResolveRef = useRef<((value: RecordedVoice | null) => void) | null>(null);
  const autoStopRef = useRef<RecordedVoice | null>(null);
  const mountedRef = useRef(true);
  const chosenMimeRef = useRef<string>("");

  useEffect(() => {
    mountedRef.current = true;
    const ok =
      typeof window !== "undefined" &&
      typeof MediaRecorder !== "undefined" &&
      !!navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === "function";
    setSupported(ok);
    return () => {
      mountedRef.current = false;
      discardRef.current = true;
      if (timerRef.current) clearInterval(timerRef.current);
      try {
        if (recorderRef.current && recorderRef.current.state !== "inactive") {
          recorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      recorderRef.current = null;
    };
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(async () => {
    if (status === "requesting" || status === "recording") return;
    if (!supported) {
      setError("Voice recording is not supported in this browser. Choose an audio file instead.");
      setStatus("error");
      return;
    }

    setStatus("requesting");
    setError(null);
    setElapsedMs(0);
    elapsedRef.current = 0;
    discardRef.current = false;
    autoStopRef.current = null;
    chunksRef.current = [];

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      if (!mountedRef.current) return;
      setError(recorderErrorMessage(err));
      setStatus("error");
      return;
    }

    if (!mountedRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    streamRef.current = stream;
    const mime = pickRecorderMime();
    chosenMimeRef.current = mime ?? "";

    let recorder: MediaRecorder;
    try {
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch (err) {
        stopTracks();
        setError(recorderErrorMessage(err));
        setStatus("error");
        return;
      }
    }

    recorderRef.current = recorder;

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
    };

    recorder.onerror = () => {
      clearTimer();
      stopTracks();
      recorderRef.current = null;
      if (!mountedRef.current) return;
      const resolve = pendingResolveRef.current;
      pendingResolveRef.current = null;
      resolve?.(null);
      setError("Recording failed. Please try again or choose an audio file instead.");
      setStatus("error");
    };

    recorder.onstop = () => {
      clearTimer();
      const durationMs = Math.min(
        MAX_VOICE_DURATION_MS,
        Math.max(0, Date.now() - startAtRef.current || elapsedRef.current)
      );
      const mimeType = recorder.mimeType || chosenMimeRef.current || "audio/webm";
      const blob = new Blob(chunksRef.current, { type: mimeType });
      chunksRef.current = [];
      stopTracks();
      recorderRef.current = null;

      const pending = pendingResolveRef.current;
      pendingResolveRef.current = null;

      if (discardRef.current || blob.size === 0) {
        discardRef.current = false;
        if (pending) pending(null);
        if (mountedRef.current) {
          setElapsedMs(0);
          setStatus("idle");
        }
        return;
      }

      const ext = extensionForMime(mimeType);
      const file = new File([blob], `voice-${Date.now()}.${ext}`, {
        type: mimeType.split(";")[0] || "audio/webm",
      });
      const result: RecordedVoice = { file, durationMs, mimeType };

      if (pending) {
        if (mountedRef.current) {
          setElapsedMs(0);
          setStatus("idle");
        }
        pending(result);
      } else {
        autoStopRef.current = result;
        if (mountedRef.current) {
          setElapsedMs(0);
          setStatus("idle");
        }
        onAutoStopRef.current?.(result);
      }
    };

    try {
      recorder.start(1000);
    } catch (err) {
      stopTracks();
      recorderRef.current = null;
      setError(recorderErrorMessage(err));
      setStatus("error");
      return;
    }

    startAtRef.current = Date.now();
    setStatus("recording");

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startAtRef.current;
      elapsedRef.current = elapsed;
      if (!mountedRef.current) return;
      setElapsedMs(Math.min(elapsed, MAX_VOICE_DURATION_MS));
      if (elapsed >= MAX_VOICE_DURATION_MS && recorderRef.current?.state === "recording") {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    }, 200);
  }, [status, supported, clearTimer, stopTracks]);

  const stopAndSend = useCallback((): Promise<RecordedVoice | null> => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      return Promise.resolve(null);
    }
    discardRef.current = false;
    return new Promise<RecordedVoice | null>((resolve) => {
      pendingResolveRef.current = resolve;
      try {
        recorder.stop();
      } catch {
        pendingResolveRef.current = null;
        clearTimer();
        stopTracks();
        recorderRef.current = null;
        setStatus("idle");
        resolve(null);
      }
    });
  }, [clearTimer, stopTracks]);

  const cancel = useCallback(() => {
    discardRef.current = true;
    const pending = pendingResolveRef.current;
    pendingResolveRef.current = null;
    pending?.(null);
    clearTimer();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // ignore
      }
    }
    stopTracks();
    recorderRef.current = null;
    chunksRef.current = [];
    setElapsedMs(0);
    setError(null);
    setStatus("idle");
  }, [clearTimer, stopTracks]);

  return { status, elapsedMs, error, supported, start, stopAndSend, cancel };
}
