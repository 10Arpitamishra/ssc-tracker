import type { ActiveTimer } from './types';

/** Seconds of running time in a timer — paused gaps are excluded. */
export function timerElapsedSec(t: ActiveTimer | null, now = Date.now()): number {
  if (!t) return 0;
  let ms = 0;
  for (const s of t.segments) ms += (s.end ?? now) - s.start;
  return Math.max(0, Math.floor(ms / 1000));
}
export function isPaused(t: ActiveTimer | null): boolean {
  if (!t || !t.segments.length) return false;
  return t.segments[t.segments.length - 1].end !== undefined;
}
export function pauseTimer(t: ActiveTimer, now = Date.now()): ActiveTimer {
  if (isPaused(t)) return t;
  const segs = t.segments.slice();
  segs[segs.length - 1] = { ...segs[segs.length - 1], end: now };
  return { ...t, segments: segs };
}
export function resumeTimer(t: ActiveTimer, now = Date.now()): ActiveTimer {
  if (!isPaused(t)) return t;
  return { ...t, segments: [...t.segments, { start: now }] };
}
export function stopTimer(t: ActiveTimer, now = Date.now()): ActiveTimer {
  return pauseTimer(t, now);
}
