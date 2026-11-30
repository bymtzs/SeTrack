import type { Session, SessionExercise } from './types';

export type ExercisePoint = {
  sessionId: string;
  date: number;
  maxWeight: number;
  topReps: number;
  volume: number;
  sets: number;
  totalReps: number;
};

export function isDoneSet(set: { done: boolean }): boolean {
  return set.done;
}

/* ------------------------ planejado × realizado ------------------------ */

/**
 * Cada série da sessão tem dois registros independentes:
 * `plannedWeight`/`plannedReps` (o planejamento, congelado no início do treino)
 * e `weight`/`reps` (o que foi realmente executado e pode ser editado).
 * Sessões antigas podem não ter os campos planejados: nesse caso usamos o
 * valor registrado, sem alterar nem descartar nada.
 */
type TrackedSet = {
  weight: number;
  reps: number;
  plannedWeight?: number;
  plannedReps?: number;
  plannedRepsMax?: number;
  done?: boolean;
};

/** Carga planejada da série. */
export function setPlannedWeight(set: TrackedSet): number {
  return typeof set.plannedWeight === 'number' ? set.plannedWeight : set.weight;
}

/** Repetições planejadas da série. */
export function setPlannedReps(set: TrackedSet): number {
  return typeof set.plannedReps === 'number' ? set.plannedReps : set.reps;
}

/** Limite superior da faixa de repetições planejada, quando existir. */
export function setPlannedRepsMax(set: TrackedSet): number | undefined {
  return typeof set.plannedRepsMax === 'number' ? set.plannedRepsMax : undefined;
}

/** Série concluída com carga ou repetições diferentes do planejado. */
export function setWasAdjusted(set: TrackedSet): boolean {
  if (!set.done) return false;
  return (
    Math.abs(set.weight - setPlannedWeight(set)) > 0.01 || set.reps !== setPlannedReps(set)
  );
}

/** Maior carga planejada do exercício na sessão (referência de trabalho). */
export function exercisePlannedTop(exercise: { sets: TrackedSet[] }): number {
  return exercise.sets.reduce((max, set) => Math.max(max, setPlannedWeight(set)), 0);
}

/** Quantidade de séries concluídas com carga/reps fora do planejado. */
export function exerciseAdjustedSets(exercise: { sets: TrackedSet[] }): number {
  return exercise.sets.filter(setWasAdjusted).length;
}

export function sessionDuration(session: Session): number {
  const end = session.finishedAt ?? Date.now();
  return Math.max(0, end - session.startedAt);
}

export function sessionSets(session: Session): number {
  return session.exercises.reduce((acc, ex) => acc + ex.sets.filter((s) => s.done).length, 0);
}

export function sessionPlannedSets(session: Session): number {
  return session.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
}

export function sessionVolume(session: Session): number {
  return session.exercises.reduce(
    (acc, ex) =>
      acc +
      ex.sets.reduce((sum, set) => (set.done ? sum + set.weight * set.reps : sum), 0),
    0,
  );
}

export function sessionReps(session: Session): number {
  return session.exercises.reduce(
    (acc, ex) => acc + ex.sets.reduce((sum, set) => (set.done ? sum + set.reps : sum), 0),
    0,
  );
}

export function exerciseDoneSets(exercise: SessionExercise): number {
  return exercise.sets.filter((s) => s.done).length;
}

export function exerciseVolume(exercise: SessionExercise): number {
  return exercise.sets.reduce((acc, set) => (set.done ? acc + set.weight * set.reps : acc), 0);
}

export function bestSet(sets: { done: boolean; weight: number; reps: number }[]): { weight: number; reps: number } {
  let weight = 0;
  let reps = 0;
  for (const set of sets) {
    if (!set.done) continue;
    if (set.weight > weight || (set.weight === weight && set.reps > reps)) {
      weight = set.weight;
      reps = set.reps;
    }
  }
  return { weight, reps };
}

export function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

export function finishedSessions(sessions: Session[]): Session[] {
  return sessions
    .filter((s) => s.finishedAt !== null && sessionSets(s) > 0)
    .sort((a, b) => b.startedAt - a.startedAt);
}

export function exerciseNames(sessions: Session[]): string[] {
  const map = new Map<string, string>();
  for (const session of finishedSessions(sessions)) {
    for (const ex of session.exercises) {
      if (!ex.sets.some((s) => s.done)) continue;
      const key = normalizeName(ex.name);
      if (key && !map.has(key)) map.set(key, ex.name);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function exerciseHistory(sessions: Session[], exerciseName: string): ExercisePoint[] {
  const key = normalizeName(exerciseName);
  const points: ExercisePoint[] = [];
  for (const session of finishedSessions(sessions)) {
    const relevant = session.exercises.filter((ex) => normalizeName(ex.name) === key);
    if (relevant.length === 0) continue;
    const sets = relevant.flatMap((ex) => ex.sets.filter((s) => s.done));
    if (sets.length === 0) continue;
    const top = bestSet(sets);
    points.push({
      sessionId: session.id,
      date: session.startedAt,
      maxWeight: top.weight,
      topReps: top.reps,
      volume: sets.reduce((acc, set) => acc + set.weight * set.reps, 0),
      sets: sets.length,
      totalReps: sets.reduce((acc, set) => acc + set.reps, 0),
    });
  }
  return points.sort((a, b) => a.date - b.date);
}

export type PersonalRecord = {
  exercise: string;
  weight: number;
  reps: number;
  date: number;
  sessionId: string;
};

export function personalRecords(sessions: Session[]): PersonalRecord[] {
  const map = new Map<string, PersonalRecord>();
  for (const session of finishedSessions(sessions)) {
    for (const ex of session.exercises) {
      const sets = ex.sets.filter((s) => s.done);
      if (sets.length === 0) continue;
      const top = bestSet(sets);
      if (top.weight <= 0) continue;
      const key = normalizeName(ex.name);
      const current = map.get(key);
      if (!current || top.weight > current.weight || (top.weight === current.weight && top.reps > current.reps)) {
        map.set(key, {
          exercise: ex.name,
          weight: top.weight,
          reps: top.reps,
          date: session.startedAt,
          sessionId: session.id,
        });
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.weight - a.weight);
}

export function lastSessionForWorkout(sessions: Session[], workoutId: string | null): Session | null {
  if (!workoutId) return null;
  const found = finishedSessions(sessions).find((s) => s.workoutId === workoutId);
  return found ?? null;
}

export function previousSessionForWorkout(
  sessions: Session[],
  workoutId: string | null,
  current: Session,
): Session | null {
  if (!workoutId) return null;
  return (
    finishedSessions(sessions).find(
      (s) => s.workoutId === workoutId && s.startedAt < current.startedAt,
    ) ?? null
  );
}

/** Segunda-feira 00:00 até o próximo domingo 23:59 (semana atual). */
export function currentWeekRange(now = new Date()): { start: number; end: number } {
  const day = now.getDay();
  const mondayOffset = day === 0 ? 6 : day - 1;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset).getTime();
  return { start, end: start + 7 * 86400000 };
}

/** Sessões concluídas dentro da semana atual, mais recentes primeiro. */
export function sessionsInCurrentWeek(sessions: Session[], now = Date.now()): Session[] {
  const { start, end } = currentWeekRange(new Date(now));
  return finishedSessions(sessions).filter((s) => s.startedAt >= start && s.startedAt < end);
}

export function sessionsThisWeek(sessions: Session[]): number {
  return sessionsInCurrentWeek(sessions).length;
}

export type WeeklyGroupExercise = {
  name: string;
  sets: number;
  volume: number;
  topWeight: number;
  topReps: number;
};

export type WeeklyGroup = {
  group: string;
  sets: number;
  volume: number;
  exercises: WeeklyGroupExercise[];
};

/**
 * Séries efetivas concluídas nesta semana, agrupadas por grupo muscular.
 * Séries de reconhecimento não entram (elas vivem em `warmups`).
 */
export function weeklyMuscleGroups(sessions: Session[], now = Date.now()): WeeklyGroup[] {
  const map = new Map<string, WeeklyGroup>();
  for (const session of sessionsInCurrentWeek(sessions, now)) {
    for (const exercise of session.exercises) {
      const done = exercise.sets.filter((s) => s.done);
      if (done.length === 0) continue;
      const group = exercise.muscleGroup.trim() || 'Sem grupo';
      const volume = done.reduce((acc, set) => acc + set.weight * set.reps, 0);
      const top = bestSet(done);
      const entry = map.get(group) ?? { group, sets: 0, volume: 0, exercises: [] };
      entry.sets += done.length;
      entry.volume += volume;
      const existing = entry.exercises.find(
        (item) => normalizeName(item.name) === normalizeName(exercise.name),
      );
      if (existing) {
        existing.sets += done.length;
        existing.volume += volume;
        if (top.weight > existing.topWeight) {
          existing.topWeight = top.weight;
          existing.topReps = top.reps;
        }
      } else {
        entry.exercises.push({
          name: exercise.name,
          sets: done.length,
          volume,
          topWeight: top.weight,
          topReps: top.reps,
        });
      }
      map.set(group, entry);
    }
  }
  return Array.from(map.values())
    .map((group) => ({ ...group, exercises: group.exercises.sort((a, b) => b.sets - a.sets) }))
    .sort((a, b) => b.sets - a.sets);
}

function mondayOf(ts: number): number {
  const date = new Date(ts);
  const day = date.getDay();
  const offset = day === 0 ? 6 : day - 1;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - offset).getTime();
}

function addWeeks(ts: number, weeks: number): number {
  const date = new Date(ts);
  date.setDate(date.getDate() + weeks * 7);
  return date.getTime();
}

function weekLabel(ts: number): string {
  const date = new Date(ts);
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export type WeeklyGroupSetPoint = {
  weekStart: number;
  label: string;
  total: number;
  counts: Record<string, number>;
};

export type WeeklyGroupSets = {
  weeks: WeeklyGroupSetPoint[];
  groups: string[];
  totals: Record<string, number>;
  total: number;
  weeksTrained: number;
};

/**
 * Série histórica completa (da primeira à última semana com treino) de séries
 * efetivas por grupo muscular, com semanas sem treino incluídas como zero.
 */
export function weeklyMuscleGroupSets(sessions: Session[]): WeeklyGroupSets {
  const list = finishedSessions(sessions);
  if (list.length === 0) {
    return { weeks: [], groups: [], totals: {}, total: 0, weeksTrained: 0 };
  }

  const firstWeek = mondayOf(list[list.length - 1].startedAt);
  const lastWeek = mondayOf(list[0].startedAt);
  const weeks: WeeklyGroupSetPoint[] = [];
  for (let start = firstWeek; start <= lastWeek; start = addWeeks(start, 1)) {
    weeks.push({ weekStart: start, label: weekLabel(start), total: 0, counts: {} });
  }

  const totals: Record<string, number> = {};
  let total = 0;
  for (const session of list) {
    const index = Math.round((mondayOf(session.startedAt) - firstWeek) / (7 * 86400000));
    const week = weeks[index];
    if (!week) continue;
    for (const exercise of session.exercises) {
      const done = exercise.sets.filter((set) => set.done).length;
      if (done === 0) continue;
      const group = exercise.muscleGroup.trim() || 'Sem grupo';
      week.counts[group] = (week.counts[group] ?? 0) + done;
      week.total += done;
      totals[group] = (totals[group] ?? 0) + done;
      total += done;
    }
  }

  return {
    weeks,
    groups: Object.keys(totals).sort((a, b) => totals[b] - totals[a]),
    totals,
    total,
    weeksTrained: weeks.filter((week) => week.total > 0).length,
  };
}

export function weeklySeries(sessions: Session[], weeks = 8): { label: string; count: number }[] {
  const list = finishedSessions(sessions);
  const now = new Date();
  const day = now.getDay();
  const mondayOffset = day === 0 ? 6 : day - 1;
  const thisMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - mondayOffset);
  const result: { label: string; count: number }[] = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = new Date(thisMonday);
    start.setDate(start.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const count = list.filter((s) => s.startedAt >= start.getTime() && s.startedAt < end.getTime()).length;
    result.push({
      label: `${String(start.getDate()).padStart(2, '0')}/${String(start.getMonth() + 1).padStart(2, '0')}`,
      count,
    });
  }
  return result;
}

export function topExercisesByVolume(sessions: Session[], limit = 5): { name: string; volume: number; sets: number }[] {
  const map = new Map<string, { name: string; volume: number; sets: number }>();
  for (const session of finishedSessions(sessions)) {
    for (const ex of session.exercises) {
      const sets = ex.sets.filter((s) => s.done);
      if (sets.length === 0) continue;
      const key = normalizeName(ex.name);
      const volume = sets.reduce((acc, set) => acc + set.weight * set.reps, 0);
      const current = map.get(key) ?? { name: ex.name, volume: 0, sets: 0 };
      current.volume += volume;
      current.sets += sets.length;
      map.set(key, current);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.volume - a.volume).slice(0, limit);
}

export function totalTrainingTime(sessions: Session[]): number {
  return finishedSessions(sessions).reduce((acc, s) => acc + sessionDuration(s), 0);
}
