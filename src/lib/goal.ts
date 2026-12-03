import type { Session } from './types';
import type { WeeklyKey } from './profile';
import { finishedSessions } from './stats';

/** Faixa de treinos por semana que a pessoa disse pretender (questionário). */
export type WeeklyGoal = { min: number; max: number };

const GOAL_BY_KEY: Record<WeeklyKey, WeeklyGoal | null> = {
  '1_2': { min: 1, max: 2 },
  '3_4': { min: 3, max: 4 },
  '5_6': { min: 5, max: 6 },
  daily: { min: 7, max: 7 },
  undefined: null,
};

export function weeklyGoal(key?: WeeklyKey): WeeklyGoal | null {
  return key ? GOAL_BY_KEY[key] ?? null : null;
}

/** Texto curto da faixa, ex.: "3–4" ou "7". */
export function goalLabel(goal: WeeklyGoal): string {
  return goal.min === goal.max ? String(goal.min) : `${goal.min}–${goal.max}`;
}

function mondayOf(ts: number): number {
  const date = new Date(ts);
  const day = date.getDay();
  const offset = day === 0 ? 6 : day - 1;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - offset).getTime();
}

function shortLabel(ts: number): string {
  const date = new Date(ts);
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export type GoalWeek = {
  start: number;
  label: string;
  count: number;
  met: boolean;
  current: boolean;
};

/**
 * Treinos concluídos por semana (segunda a domingo) nas últimas `weeks`
 * semanas, com a informação de quais bateram a meta (`target`).
 */
export function goalWeeks(
  sessions: Session[],
  weeks: number,
  target: number,
  now = Date.now(),
): GoalWeek[] {
  const counts = new Map<number, number>();
  for (const session of finishedSessions(sessions)) {
    const start = mondayOf(session.startedAt);
    counts.set(start, (counts.get(start) ?? 0) + 1);
  }

  const thisMonday = mondayOf(now);
  const result: GoalWeek[] = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const date = new Date(thisMonday);
    date.setDate(date.getDate() - i * 7);
    const start = date.getTime();
    const count = counts.get(start) ?? 0;
    result.push({
      start,
      label: shortLabel(start),
      count,
      met: Number.isFinite(target) && count >= target,
      current: i === 0,
    });
  }
  return result;
}

export type WeeklyGoalProgress = {
  goal: WeeklyGoal;
  done: number;
  met: boolean;
  /** Semanas consecutivas batendo a meta (a semana atual conta se já bateu). */
  streak: number;
};

/**
 * Progresso da meta na semana atual e sequência de semanas batendo a meta.
 * A semana em andamento não quebra a sequência antes de terminar: se ainda
 * não bateu a meta, a contagem começa na semana anterior.
 */
export function weeklyGoalProgress(
  sessions: Session[],
  goal: WeeklyGoal,
  now = Date.now(),
): WeeklyGoalProgress {
  const counts = new Map<number, number>();
  let earliest = Number.POSITIVE_INFINITY;
  for (const session of finishedSessions(sessions)) {
    const start = mondayOf(session.startedAt);
    counts.set(start, (counts.get(start) ?? 0) + 1);
    earliest = Math.min(earliest, start);
  }

  const thisMonday = mondayOf(now);
  const done = counts.get(thisMonday) ?? 0;

  let streak = 0;
  let cursor = thisMonday;
  if (done >= goal.min) {
    streak = 1;
  }
  cursor = new Date(thisMonday).setDate(new Date(thisMonday).getDate() - 7);

  for (let guard = 0; guard < 520; guard += 1) {
    if (cursor < earliest) break;
    const count = counts.get(cursor) ?? 0;
    if (count < goal.min) break;
    streak += 1;
    cursor = new Date(cursor).setDate(new Date(cursor).getDate() - 7);
  }

  return { goal, done, met: done >= goal.min, streak };
}
