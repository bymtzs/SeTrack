import type { Exercise, Session, SetPlan, WarmupPlan, Workout } from './types';
import { maxSetWeight, uid } from './utils';
import { warmupCalculatedLoad } from './warmup';

export function newSet(reps = 10, weight = 0, repsMax?: number): SetPlan {
  const base: SetPlan = { id: uid(), reps, weight };
  if (repsMax && repsMax > reps) base.repsMax = repsMax;
  return base;
}

export function newWarmup(percent = 40, reps = 10, restSec = 60): WarmupPlan {
  return { id: uid(), percent, reps, restSec };
}

/** Próximo percentual sugerido para uma progressão de aquecimento. */
export function nextWarmupPercent(warmups: WarmupPlan[]): number {
  const last = warmups.reduce((max, warmup) => (warmup.percent > max ? warmup.percent : max), 0);
  if (last === 0) return 40;
  return Math.min(90, last + 10);
}

export function newExercise(overrides: Partial<Exercise> = {}): Exercise {
  return {
    id: uid(),
    name: '',
    muscleGroup: '',
    restSec: 90,
    notes: '',
    sets: [newSet(), newSet(), newSet()],
    warmups: [],
    warmupRef: 'work',
    ...overrides,
  };
}

export function newWorkout(overrides: Partial<Workout> = {}): Workout {
  const now = Date.now();
  return {
    id: uid(),
    name: 'Novo treino',
    description: '',
    accent: 0,
    exercises: [],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

export function sessionFromWorkout(workout: Workout): Session {
  return {
    id: uid(),
    workoutId: workout.id,
    workoutName: workout.name,
    startedAt: Date.now(),
    finishedAt: null,
    note: '',
    exercises: workout.exercises.map((exercise) => {
      const basis = exercise.warmupRef ?? 'work';
      const workWeight = maxSetWeight(exercise.sets);
      return {
        id: uid(),
        name: exercise.name,
        muscleGroup: exercise.muscleGroup,
        restSec: exercise.restSec,
        notes: exercise.notes,
        sets: exercise.sets.map((set) => ({
          id: uid(),
          plannedReps: set.reps,
          plannedRepsMax: set.repsMax,
          plannedWeight: set.weight,
          reps: set.reps,
          weight: set.weight,
          done: false,
          completedAt: null,
        })),
        warmups: (exercise.warmups ?? []).map((warmup) => ({
          id: uid(),
          percent: warmup.percent,
          reps: warmup.reps,
          weight:
            warmupCalculatedLoad(
              basis,
              { workWeight, oneRepMax: exercise.oneRepMax },
              warmup.percent,
            ) ?? 0,
          restSec: warmup.restSec,
          basis,
          done: false,
          completedAt: null,
        })),
      };
    }),
  };
}

type SeedExercise = [name: string, group: string, sets: number, reps: number, weight: number, rest: number];

function buildWorkout(
  name: string,
  description: string,
  accent: number,
  entries: SeedExercise[],
): Workout {
  return newWorkout({
    name,
    description,
    accent,
    exercises: entries.map(([exerciseName, group, sets, reps, weight, rest]) =>
      newExercise({
        name: exerciseName,
        muscleGroup: group,
        restSec: rest,
        sets: Array.from({ length: sets }, () => newSet(reps, weight)),
      }),
    ),
  });
}

/** Optional starter plan the user can create explicitly from an empty state. */
export function starterPlan(): Workout[] {
  const base = Date.now();
  const plan = [
    buildWorkout('Treino A — Peito e tríceps', 'Empurrar · foco em peitoral', 0, [
      ['Supino reto com barra', 'Peito', 4, 10, 0, 120],
      ['Supino inclinado com halteres', 'Peito', 3, 12, 0, 90],
      ['Crucifixo na máquina', 'Peito', 3, 15, 0, 60],
      ['Tríceps na polia', 'Tríceps', 4, 12, 0, 60],
      ['Tríceps testa', 'Tríceps', 3, 12, 0, 60],
    ]),
    buildWorkout('Treino B — Costas e bíceps', 'Puxar · largura e espessura', 2, [
      ['Puxada frontal', 'Costas', 4, 10, 0, 90],
      ['Remada curvada', 'Costas', 4, 10, 0, 120],
      ['Remada unilateral', 'Costas', 3, 12, 0, 75],
      ['Rosca direta', 'Bíceps', 4, 12, 0, 60],
      ['Rosca martelo', 'Bíceps', 3, 12, 0, 60],
    ]),
    buildWorkout('Treino C — Pernas', 'Agachamento, empurrar e posterior', 1, [
      ['Agachamento livre', 'Pernas', 4, 8, 0, 150],
      ['Leg press', 'Pernas', 4, 12, 0, 90],
      ['Cadeira extensora', 'Pernas', 3, 15, 0, 60],
      ['Mesa flexora', 'Pernas', 3, 12, 0, 60],
      ['Panturrilha em pé', 'Panturrilha', 4, 20, 0, 45],
    ]),
    buildWorkout('Treino D — Ombros e abdômen', 'Deltoides e core', 4, [
      ['Desenvolvimento com halteres', 'Ombros', 4, 10, 0, 90],
      ['Elevação lateral', 'Ombros', 4, 15, 0, 60],
      ['Elevação frontal', 'Ombros', 3, 12, 0, 60],
      ['Abdominal na polia', 'Abdômen', 3, 15, 0, 45],
      ['Prancha', 'Abdômen', 3, 1, 0, 45],
    ]),
  ];
  return plan.map((workout, index) => ({
    ...workout,
    createdAt: base + index,
    updatedAt: base + index,
  }));
}
