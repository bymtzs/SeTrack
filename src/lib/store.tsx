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
import * as db from './db';
import type { BackupFile, Session, Settings, Workout } from './types';
import { uid } from './utils';
import { sessionFromWorkout } from './factories';

const DEFAULT_SETTINGS: Settings = {
  name: '',
  defaultRestSec: 90,
  sound: true,
  vibration: true,
};

type AppState = {
  ready: boolean;
  loadError: string | null;
  workouts: Workout[];
  sessions: Session[];
  settings: Settings;
  active: Session | null;
};

type AppContextValue = AppState & {
  saveWorkout: (workout: Workout) => Promise<void>;
  deleteWorkout: (id: string) => Promise<void>;
  duplicateWorkout: (id: string) => Promise<Workout | null>;
  addWorkouts: (workouts: Workout[]) => Promise<void>;
  startSession: (workout: Workout) => Session;
  updateActive: (updater: (session: Session) => Session) => void;
  finishSession: (note?: string) => Session | null;
  discardSession: () => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  updateSession: (session: Session) => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => void;
  exportBackup: () => BackupFile;
  importBackup: (data: BackupFile, mode: 'replace' | 'merge') => Promise<void>;
  resetEverything: () => Promise<void>;
  reload: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>({
    ready: false,
    loadError: null,
    workouts: [],
    sessions: [],
    settings: DEFAULT_SETTINGS,
    active: null,
  });

  const activeWrite = useRef<Promise<void>>(Promise.resolve());

  const load = useCallback(async () => {
    try {
      const data = await db.loadAllData();
      const [storedSettings, storedActive] = await Promise.all([
        db.getMeta<Settings>('settings'),
        db.getMeta<Session>('activeSession'),
      ]);
      setState({
        ready: true,
        loadError: null,
        workouts: data.workouts,
        sessions: data.sessions,
        settings: { ...DEFAULT_SETTINGS, ...(storedSettings ?? {}) },
        active: storedActive ?? null,
      });
    } catch (error) {
      setState((prev) => ({
        ...prev,
        ready: true,
        loadError: error instanceof Error ? error.message : 'Não foi possível carregar os dados locais.',
      }));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const persistActive = useCallback((session: Session | null) => {
    activeWrite.current = activeWrite.current
      .then(() => (session ? db.setMeta('activeSession', session) : db.deleteMeta('activeSession')))
      .catch(() => undefined);
  }, []);

  const saveWorkout = useCallback(async (workout: Workout) => {
    const next: Workout = { ...workout, updatedAt: Date.now() };
    await db.putWorkout(next);
    setState((prev) => {
      const exists = prev.workouts.some((w) => w.id === next.id);
      return {
        ...prev,
        workouts: exists
          ? prev.workouts.map((w) => (w.id === next.id ? next : w))
          : [...prev.workouts, next],
      };
    });
  }, []);

  const deleteWorkout = useCallback(async (id: string) => {
    await db.removeWorkout(id);
    setState((prev) => ({ ...prev, workouts: prev.workouts.filter((w) => w.id !== id) }));
  }, []);

  const duplicateWorkout = useCallback(async (id: string) => {
    const source = state.workouts.find((w) => w.id === id);
    if (!source) return null;
    const copy: Workout = {
      ...source,
      id: uid(),
      name: `${source.name} (cópia)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      exercises: source.exercises.map((exercise) => ({
        ...exercise,
        id: uid(),
        sets: exercise.sets.map((set) => ({ ...set, id: uid() })),
        warmups: (exercise.warmups ?? []).map((warmup) => ({ ...warmup, id: uid() })),
      })),
    };
    await db.putWorkout(copy);
    setState((prev) => ({ ...prev, workouts: [...prev.workouts, copy] }));
    return copy;
  }, [state.workouts]);

  const addWorkouts = useCallback(async (workouts: Workout[]) => {
    for (const workout of workouts) {
      await db.putWorkout(workout);
    }
    setState((prev) => ({ ...prev, workouts: [...prev.workouts, ...workouts] }));
  }, []);

  const startSession = useCallback((workout: Workout) => {
    const session = sessionFromWorkout(workout);
    setState((prev) => ({ ...prev, active: session }));
    persistActive(session);
    return session;
  }, [persistActive]);

  const updateActive = useCallback((updater: (session: Session) => Session) => {
    setState((prev) => {
      if (!prev.active) return prev;
      const next = updater(prev.active);
      persistActive(next);
      return { ...prev, active: next };
    });
  }, [persistActive]);

  const finishSession = useCallback((note?: string) => {
    if (!state.active) return null;
    const active = state.active;
    const hasWork = active.exercises.some((ex) => ex.sets.some((s) => s.done));
    if (!hasWork) return null;
    const finished: Session = {
      ...active,
      finishedAt: Date.now(),
      note: note ?? active.note,
    };
    setState((prev) => ({
      ...prev,
      active: null,
      sessions: [finished, ...prev.sessions],
    }));
    persistActive(null);
    void db.putSession(finished);
    return finished;
  }, [state.active, persistActive]);

  const discardSession = useCallback(async () => {
    setState((prev) => ({ ...prev, active: null }));
    await db.deleteMeta('activeSession');
  }, []);

  const deleteSession = useCallback(async (id: string) => {
    await db.removeSession(id);
    setState((prev) => ({ ...prev, sessions: prev.sessions.filter((s) => s.id !== id) }));
  }, []);

  const updateSession = useCallback(async (session: Session) => {
    await db.putSession(session);
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((item) => (item.id === session.id ? session : item)),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setState((prev) => {
      const next = { ...prev.settings, ...patch };
      void db.setMeta('settings', next);
      return { ...prev, settings: next };
    });
  }, []);

  const exportBackup = useCallback((): BackupFile => ({
    app: 'settrack',
    version: 1,
    exportedAt: new Date().toISOString(),
    workouts: state.workouts,
    sessions: state.sessions,
    settings: state.settings,
  }), [state.workouts, state.sessions, state.settings]);

  const importBackup = useCallback(async (data: BackupFile, mode: 'replace' | 'merge') => {
    if (mode === 'replace') {
      await db.replaceAllData(data.workouts, data.sessions);
      await db.deleteMeta('activeSession');
      setState((prev) => ({
        ...prev,
        workouts: data.workouts,
        sessions: [...data.sessions].sort((a, b) => b.startedAt - a.startedAt),
        settings: data.settings ? { ...prev.settings, ...data.settings } : prev.settings,
        active: null,
      }));
      if (data.settings) await db.setMeta('settings', data.settings);
      return;
    }
    const workoutIds = new Set(state.workouts.map((w) => w.id));
    const sessionIds = new Set(state.sessions.map((s) => s.id));
    const newWorkouts = data.workouts.filter((w) => !workoutIds.has(w.id));
    const newSessions = data.sessions.filter((s) => !sessionIds.has(s.id));
    for (const workout of newWorkouts) await db.putWorkout(workout);
    for (const session of newSessions) await db.putSession(session);
    setState((prev) => ({
      ...prev,
      workouts: [...prev.workouts, ...newWorkouts],
      sessions: [...prev.sessions, ...newSessions].sort((a, b) => b.startedAt - a.startedAt),
    }));
  }, [state.workouts, state.sessions]);

  const resetEverything = useCallback(async () => {
    await db.clearAllData();
    setState((prev) => ({
      ...prev,
      workouts: [],
      sessions: [],
      active: null,
      settings: DEFAULT_SETTINGS,
    }));
  }, []);

  const value = useMemo<AppContextValue>(() => ({
    ...state,
    saveWorkout,
    deleteWorkout,
    duplicateWorkout,
    addWorkouts,
    startSession,
    updateActive,
    finishSession,
    discardSession,
    deleteSession,
    updateSession,
    updateSettings,
    exportBackup,
    importBackup,
    resetEverything,
    reload: load,
  }), [
    state,
    saveWorkout,
    deleteWorkout,
    duplicateWorkout,
    addWorkouts,
    startSession,
    updateActive,
    finishSession,
    discardSession,
    deleteSession,
    updateSession,
    updateSettings,
    exportBackup,
    importBackup,
    resetEverything,
    load,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de AppProvider');
  return ctx;
}

export { DEFAULT_SETTINGS };
