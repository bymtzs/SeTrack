export type SetPlan = {
  id: string;
  reps: number;
  /** Optional upper bound when the set uses a repetition range (e.g. 8–12). */
  repsMax?: number;
  weight: number;
};

/**
 * Série de reconhecimento (aquecimento).
 * A carga em kg é derivada do percentual sobre a referência do exercício:
 * carga da maior série efetiva (padrão) ou 1RM.
 */
export type WarmupPlan = {
  id: string;
  percent: number;
  reps: number;
  restSec: number;
};

export type WarmupBasis = 'work' | '1rm';

export type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
  restSec: number;
  notes: string;
  sets: SetPlan[];
  /** Séries preparatórias, sempre exibidas antes das séries efetivas. */
  warmups?: WarmupPlan[];
  /** Base do percentual das séries de reconhecimento. */
  warmupRef?: WarmupBasis;
  /** Referência em kg quando `warmupRef` é '1rm'. */
  oneRepMax?: number;
};

export type Workout = {
  id: string;
  name: string;
  description: string;
  accent: number;
  exercises: Exercise[];
  createdAt: number;
  updatedAt: number;
};

export type LoggedSet = {
  id: string;
  plannedReps: number;
  plannedRepsMax?: number;
  plannedWeight: number;
  reps: number;
  weight: number;
  done: boolean;
  completedAt: number | null;
  /** Repetições que sobraram no fim da série (RIR). 0 = falha. */
  rir?: number;
};

/** Série de reconhecimento já dentro da sessão, com a carga calculada congelada. */
export type LoggedWarmup = {
  id: string;
  percent: number;
  reps: number;
  weight: number;
  restSec: number;
  basis: WarmupBasis;
  done: boolean;
  completedAt: number | null;
};

export type SessionExercise = {
  id: string;
  name: string;
  muscleGroup: string;
  restSec: number;
  notes: string;
  sets: LoggedSet[];
  /** Séries de reconhecimento — não entram em volume, séries feitas ou recordes. */
  warmups?: LoggedWarmup[];
};

export type Session = {
  id: string;
  workoutId: string | null;
  workoutName: string;
  startedAt: number;
  finishedAt: number | null;
  exercises: SessionExercise[];
  note: string;
};

export type Settings = {
  name: string;
  defaultRestSec: number;
  sound: boolean;
  vibration: boolean;
};

export type RestState = {
  exerciseId: string | null;
  label: string;
  totalSec: number;
  endsAt: number | null;
  pausedRemainingMs: number | null;
  startedAt: number;
};

export type BackupFile = {
  app: 'settrack' | 'fittrack';
  version: number;
  exportedAt: string;
  workouts: Workout[];
  sessions: Session[];
  settings?: Settings;
};
