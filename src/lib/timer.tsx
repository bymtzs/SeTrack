import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { deleteMeta, getMeta, setMeta } from './db';
import type { RestState } from './types';
import { playChime, primeAudio, vibrate } from './sound';
import { useApp } from './store';

type RestTimerValue = {
  rest: RestState | null;
  remainingMs: number;
  totalMs: number;
  finished: boolean;
  now: number;
  start: (seconds: number, label: string, exerciseId?: string | null) => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  skip: () => void;
  addTime: (seconds: number) => void;
  dismiss: () => void;
};

const RestTimerContext = createContext<RestTimerValue | null>(null);

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const { settings } = useApp();
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const [rest, setRest] = useState<RestState | null>(null);
  const [finished, setFinished] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const hydrated = useRef(false);
  const alarmPlayed = useRef(false);

  useEffect(() => {
    let alive = true;
    getMeta<RestState>('restTimer')
      .then((stored) => {
        if (!alive || !stored) return;
        const remaining = stored.endsAt !== null
          ? stored.endsAt - Date.now()
          : stored.pausedRemainingMs ?? 0;
        if (remaining > 0) {
          setRest(stored);
        } else if (stored.endsAt !== null) {
          setRest(stored);
          setFinished(true);
          alarmPlayed.current = true;
        }
      })
      .catch(() => undefined)
      .finally(() => {
        hydrated.current = true;
        setNow(Date.now());
      });
    return () => {
      alive = false;
    };
  }, []);

  const persist = useCallback((value: RestState | null) => {
    if (!hydrated.current) return;
    if (value) void setMeta('restTimer', value).catch(() => undefined);
    else void deleteMeta('restTimer').catch(() => undefined);
  }, []);

  const update = useCallback((next: RestState | null) => {
    setRest(next);
    setNow(Date.now());
    persist(next);
  }, [persist]);

  // Display tick only — the countdown itself is always derived from timestamps.
  const endsAt = rest?.endsAt ?? null;
  useEffect(() => {
    if (endsAt === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [endsAt]);

  useEffect(() => {
    if (!rest || rest.endsAt === null) return;
    if (now >= rest.endsAt && !finished) {
      setFinished(true);
      if (!alarmPlayed.current) {
        alarmPlayed.current = true;
        if (settingsRef.current.sound) playChime();
        if (settingsRef.current.vibration) vibrate([220, 90, 220, 90, 320]);
      }
    }
  }, [now, rest, finished]);

  const start = useCallback((seconds: number, label: string, exerciseId: string | null = null) => {
    // Rest disabled for this exercise: never start a countdown.
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    primeAudio();
    const safe = Math.max(5, Math.round(seconds));
    alarmPlayed.current = false;
    setFinished(false);
    update({
      exerciseId,
      label,
      totalSec: safe,
      endsAt: Date.now() + safe * 1000,
      pausedRemainingMs: null,
      startedAt: Date.now(),
    });
  }, [update]);

  const pause = useCallback(() => {
    setRest((prev) => {
      if (!prev || prev.endsAt === null) return prev;
      const remaining = Math.max(0, prev.endsAt - Date.now());
      const next: RestState = { ...prev, endsAt: null, pausedRemainingMs: remaining };
      persist(next);
      return next;
    });
    setNow(Date.now());
  }, [persist]);

  const resume = useCallback(() => {
    setRest((prev) => {
      if (!prev || prev.pausedRemainingMs === null) return prev;
      const remaining = Math.max(0, prev.pausedRemainingMs);
      const next: RestState = {
        ...prev,
        endsAt: Date.now() + remaining,
        pausedRemainingMs: null,
      };
      persist(next);
      return next;
    });
    setFinished(false);
    alarmPlayed.current = false;
    setNow(Date.now());
  }, [persist]);

  const reset = useCallback(() => {
    setRest((prev) => {
      if (!prev) return prev;
      const next: RestState = {
        ...prev,
        endsAt: Date.now() + prev.totalSec * 1000,
        pausedRemainingMs: null,
      };
      persist(next);
      return next;
    });
    setFinished(false);
    alarmPlayed.current = false;
    setNow(Date.now());
  }, [persist]);

  const skip = useCallback(() => {
    setFinished(false);
    alarmPlayed.current = true;
    update(null);
  }, [update]);

  const addTime = useCallback((seconds: number) => {
    primeAudio();
    setRest((prev) => {
      if (!prev) return prev;
      const delta = seconds * 1000;
      const next: RestState = prev.endsAt !== null
        ? { ...prev, endsAt: prev.endsAt + delta, totalSec: Math.max(5, prev.totalSec + seconds) }
        : { ...prev, pausedRemainingMs: Math.max(0, (prev.pausedRemainingMs ?? 0) + delta) };
      persist(next);
      return next;
    });
    setFinished(false);
    alarmPlayed.current = false;
    setNow(Date.now());
  }, [persist]);

  const dismiss = useCallback(() => {
    setFinished(false);
    alarmPlayed.current = true;
    // The countdown already reached zero: clear it so the alarm cannot retrigger.
    update(null);
  }, [update]);

  const remainingMs = rest
    ? rest.endsAt !== null
      ? Math.max(0, rest.endsAt - now)
      : Math.max(0, rest.pausedRemainingMs ?? 0)
    : 0;

  const value = useMemo<RestTimerValue>(() => ({
    rest,
    remainingMs,
    totalMs: (rest?.totalSec ?? 0) * 1000,
    finished,
    now,
    start,
    pause,
    resume,
    reset,
    skip,
    addTime,
    dismiss,
  }), [rest, remainingMs, finished, now, start, pause, resume, reset, skip, addTime, dismiss]);

  return <RestTimerContext.Provider value={value}>{children}</RestTimerContext.Provider>;
}

export function useRestTimer(): RestTimerValue {
  const ctx = useContext(RestTimerContext);
  if (!ctx) throw new Error('useRestTimer deve ser usado dentro de RestTimerProvider');
  return ctx;
}
