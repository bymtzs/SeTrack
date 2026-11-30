import { getMeta, setMeta } from './db';

/**
 * Respostas do questionário inicial. Tudo é opcional: a pessoa pode pular
 * qualquer pergunta e editar depois em Meu perfil. As respostas ficam no
 * banco da conta (nada é enviado para fora do aparelho) e não geram
 * prescrição automática de treino.
 */

export type ExperienceKey = 'beginner' | 'intermediate' | 'advanced' | 'prefer_not';
export type PracticeKey = 'starting' | 'lt6m' | '6m_1y' | '1_3y' | 'gt3y';
export type WeeklyKey = '1_2' | '3_4' | '5_6' | 'daily' | 'undefined';
export type GoalKey =
  | 'strength'
  | 'endurance'
  | 'fitness'
  | 'mobility'
  | 'health'
  | 'consistency'
  | 'other';
export type MetricKey = 'load' | 'reps' | 'consistency' | 'volume' | 'conditioning' | 'goals';
export type PlaceKey = 'gym' | 'home' | 'outdoor' | 'other';
export type TrainingTypeKey = 'strength' | 'functional' | 'calisthenics' | 'sport' | 'other' | 'multiple';

export type ProfileAnswers = {
  experience?: ExperienceKey;
  practiceTime?: PracticeKey;
  weeklyDays?: WeeklyKey;
  primaryGoal?: GoalKey;
  secondaryGoals: GoalKey[];
  trackingMetrics: MetricKey[];
  place?: PlaceKey;
  trainingType?: TrainingTypeKey;
  notes: string;
  /** Concluiu ou pulou o questionário inicial. */
  onboardingDone: boolean;
  updatedAt: number;
};

export const EMPTY_PROFILE: ProfileAnswers = {
  secondaryGoals: [],
  trackingMetrics: [],
  notes: '',
  onboardingDone: false,
  updatedAt: 0,
};

type Option<K extends string> = { key: K; label: string };

export const EXPERIENCE_OPTIONS: Option<ExperienceKey>[] = [
  { key: 'beginner', label: 'Iniciante' },
  { key: 'intermediate', label: 'Intermediário' },
  { key: 'advanced', label: 'Avançado' },
  { key: 'prefer_not', label: 'Prefiro não informar' },
];

export const PRACTICE_OPTIONS: Option<PracticeKey>[] = [
  { key: 'starting', label: 'Ainda estou começando' },
  { key: 'lt6m', label: 'Menos de 6 meses' },
  { key: '6m_1y', label: 'Entre 6 meses e 1 ano' },
  { key: '1_3y', label: 'Entre 1 e 3 anos' },
  { key: 'gt3y', label: 'Mais de 3 anos' },
];

export const WEEKLY_OPTIONS: Option<WeeklyKey>[] = [
  { key: '1_2', label: '1 a 2 dias' },
  { key: '3_4', label: '3 a 4 dias' },
  { key: '5_6', label: '5 a 6 dias' },
  { key: 'daily', label: 'Todos os dias' },
  { key: 'undefined', label: 'Ainda não tenho uma frequência definida' },
];

export const GOAL_OPTIONS: Option<GoalKey>[] = [
  { key: 'strength', label: 'Ganhar força' },
  { key: 'endurance', label: 'Desenvolver resistência muscular' },
  { key: 'fitness', label: 'Melhorar o condicionamento físico' },
  { key: 'mobility', label: 'Melhorar a mobilidade e a flexibilidade' },
  { key: 'health', label: 'Melhorar a saúde e a qualidade de vida' },
  { key: 'consistency', label: 'Criar consistência na prática de exercícios' },
  { key: 'other', label: 'Outro' },
];

export const METRIC_OPTIONS: Option<MetricKey>[] = [
  { key: 'load', label: 'Aumento de cargas utilizadas' },
  { key: 'reps', label: 'Evolução nas repetições' },
  { key: 'consistency', label: 'Aumento da consistência dos treinos' },
  { key: 'volume', label: 'Evolução do volume de treinamento' },
  { key: 'conditioning', label: 'Melhora do condicionamento' },
  { key: 'goals', label: 'Cumprimento dos objetivos pessoais' },
];

export const PLACE_OPTIONS: Option<PlaceKey>[] = [
  { key: 'gym', label: 'Academia' },
  { key: 'home', label: 'Em casa' },
  { key: 'outdoor', label: 'Ao ar livre' },
  { key: 'other', label: 'Outros locais' },
];

export const TRAINING_TYPE_OPTIONS: Option<TrainingTypeKey>[] = [
  { key: 'strength', label: 'Musculação' },
  { key: 'functional', label: 'Treinamento funcional' },
  { key: 'calisthenics', label: 'Calistenia' },
  { key: 'sport', label: 'Treinamento esportivo' },
  { key: 'other', label: 'Outro' },
  { key: 'multiple', label: 'Mais de um tipo' },
];

const EXPERIENCE_LABELS = labelMap(EXPERIENCE_OPTIONS);
const PRACTICE_LABELS = labelMap(PRACTICE_OPTIONS);
const WEEKLY_LABELS = labelMap(WEEKLY_OPTIONS);
const GOAL_LABELS = labelMap(GOAL_OPTIONS);
const METRIC_LABELS = labelMap(METRIC_OPTIONS);
const PLACE_LABELS = labelMap(PLACE_OPTIONS);
const TRAINING_TYPE_LABELS = labelMap(TRAINING_TYPE_OPTIONS);

function labelMap<K extends string>(options: Option<K>[]): Record<string, string> {
  return options.reduce<Record<string, string>>((acc, option) => {
    acc[option.key] = option.label;
    return acc;
  }, {});
}

export function experienceLabel(key?: ExperienceKey): string | null {
  return key ? EXPERIENCE_LABELS[key] ?? null : null;
}

export function practiceLabel(key?: PracticeKey): string | null {
  return key ? PRACTICE_LABELS[key] ?? null : null;
}

export function weeklyLabel(key?: WeeklyKey): string | null {
  return key ? WEEKLY_LABELS[key] ?? null : null;
}

export function goalLabel(key: GoalKey): string {
  return GOAL_LABELS[key] ?? key;
}

export function metricLabel(key: MetricKey): string {
  return METRIC_LABELS[key] ?? key;
}

export function placeLabel(key?: PlaceKey): string | null {
  return key ? PLACE_LABELS[key] ?? null : null;
}

export function trainingTypeLabel(key?: TrainingTypeKey): string | null {
  return key ? TRAINING_TYPE_LABELS[key] ?? null : null;
}

export async function loadProfile(): Promise<ProfileAnswers> {
  const stored = await getMeta<Partial<ProfileAnswers>>('profile');
  if (!stored) return { ...EMPTY_PROFILE };
  return {
    ...EMPTY_PROFILE,
    ...stored,
    secondaryGoals: Array.isArray(stored.secondaryGoals) ? stored.secondaryGoals : [],
    trackingMetrics: Array.isArray(stored.trackingMetrics) ? stored.trackingMetrics : [],
    notes: typeof stored.notes === 'string' ? stored.notes : '',
  };
}

export async function saveProfile(patch: Partial<ProfileAnswers>): Promise<ProfileAnswers> {
  const current = await loadProfile();
  const next: ProfileAnswers = { ...current, ...patch, updatedAt: Date.now() };
  await setMeta('profile', next);
  return next;
}
