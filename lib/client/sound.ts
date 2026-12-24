let audioContext: AudioContext | null = null;

/**
 * Plays a short notification beep. Safe to call from any environment; returns
 * false when Web Audio is unavailable or blocked by autoplay policies.
 * Callers should invoke this from a user-gesture-resumed context when possible.
 */
export function playBeep(): boolean {
  if (typeof window === "undefined") return false;
  const Ctor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return false;
  try {
    if (!audioContext || audioContext.state === "closed") {
      audioContext = new Ctor();
    }
    const ctx = audioContext;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.value = 760;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.18);
    return true;
  } catch {
    return false;
  }
}
