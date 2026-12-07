import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { todayStr } from '../lib/dates';
import { runRollover } from '../store/actions';
import type { Activity, BucketId, Category } from '../lib/types';

export interface TimerPreset { category?: Category; bucket?: BucketId; topicId?: string; activity?: Activity }
export interface LogPreset { bucket: BucketId; tab?: 'topic' | 'questions' | 'vocab'; topicId?: string; date?: string; attempted?: number }

interface UI {
  today: string;
  timerOpen: boolean;
  timerPreset: TimerPreset | null;
  openTimer: (p?: TimerPreset) => void;
  closeTimer: () => void;
  logPreset: LogPreset | null;
  openLog: (p: LogPreset) => void;
  closeLog: () => void;
  toast: (msg: string, tone?: 'bad') => void;
}
const Ctx = createContext<UI | null>(null);
export const useUI = () => useContext(Ctx)!;

/** Today's date; re-checked every 30 s so the app rolls over at midnight while open. */
function useTodayInternal() {
  const [today, setToday] = useState(todayStr());
  useEffect(() => {
    const id = setInterval(() => {
      const t = todayStr();
      setToday((prev) => {
        if (prev !== t) runRollover(t);
        return t;
      });
    }, 30_000);
    return () => clearInterval(id);
  }, []);
  return today;
}

export function useNow(ms = 1000, active = true) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms, active]);
  return now;
}

export function UIProvider({ children }: { children: ReactNode }) {
  const today = useTodayInternal();
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerPreset, setTimerPreset] = useState<TimerPreset | null>(null);
  const [logPreset, setLogPreset] = useState<LogPreset | null>(null);
  const [toasts, setToasts] = useState<{ id: number; msg: string; tone?: 'bad' }[]>([]);
  const toast = useCallback((msg: string, tone?: 'bad') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  const value = useMemo<UI>(() => ({
    today,
    timerOpen,
    timerPreset,
    openTimer: (p) => { setTimerPreset(p ?? null); setTimerOpen(true); },
    closeTimer: () => setTimerOpen(false),
    logPreset,
    openLog: (p) => setLogPreset(p),
    closeLog: () => setLogPreset(null),
    toast,
  }), [today, timerOpen, timerPreset, logPreset, toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.tone ?? ''}`}>{t.msg}</div>)}
      </div>
    </Ctx.Provider>
  );
}
