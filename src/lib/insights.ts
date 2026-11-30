import type { Session } from './types';
import { bestSet, finishedSessions, normalizeName } from './stats';
import { formatWeight } from './utils';

/**
 * Validação de números críticos (carga e repetições).
 *
 * As regras são sempre relativas ao próprio histórico do usuário — nunca
 * limites universais de carga ou desempenho. Servem para pegar erros de
 * digitação e nunca bloqueiam o registro: o usuário pode manter o valor.
 */

export type WeightReference = {
  /** Mediana das cargas máximas das últimas sessões com este exercício. */
  median: number;
  /** Quantas sessões entraram na referência (mínimo 2). */
  samples: number;
};

/**
 * Referência de carga de um exercício a partir das sessões concluídas.
 * `null` quando há menos de duas sessões com carga registrada — nesse caso
 * não existe base confiável para comparar.
 */
export function exerciseWeightReference(
  sessions: Session[],
  exerciseName: string,
  limit = 3,
): WeightReference | null {
  const key = normalizeName(exerciseName);
  if (!key) return null;

  const values: number[] = [];
  for (const session of finishedSessions(sessions)) {
    if (values.length >= limit) break;
    const tops = session.exercises
      .filter((exercise) => normalizeName(exercise.name) === key)
      .map((exercise) => bestSet(exercise.sets).weight)
      .filter((weight) => weight > 0);
    if (tops.length === 0) continue;
    values.push(Math.max(...tops));
  }

  if (values.length < 2) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];

  return { median, samples: values.length };
}

export type NumberCheck =
  | { suspicious: false }
  | { suspicious: true; message: string };

/**
 * Carga muito distante da mediana recente do exercício.
 * A margem é ampla e exige diferença absoluta mínima, para não incomodar
 * em cargas pequenas ou em pequenos ajustes de semana para semana.
 */
export function checkWeightValue(value: number, reference: WeightReference | null): NumberCheck {
  if (!reference || !Number.isFinite(value) || value <= 0) return { suspicious: false };

  const { median, samples } = reference;
  if (Math.abs(value - median) < 5) return { suspicious: false };

  const ratio = value / median;
  if (ratio <= 2.2 && ratio >= 0.35) return { suspicious: false };

  return {
    suspicious: true,
    message: `Você registrou ${formatWeight(value)}. Nas últimas ${samples} sessões deste exercício a carga ficou perto de ${formatWeight(median)}. Esse valor parece diferente dos seus registros anteriores.`,
  };
}

/**
 * Repetições muito acima do planejado para a série — sinal comum de dígito
 * a mais (por exemplo, 100 no lugar de 10).
 */
export function checkRepsValue(reps: number, plannedReps?: number): NumberCheck {
  if (!plannedReps || plannedReps <= 0 || !Number.isFinite(reps) || reps <= 0) {
    return { suspicious: false };
  }
  const threshold = Math.max(plannedReps * 2.5, plannedReps + 15);
  if (reps <= threshold) return { suspicious: false };

  return {
    suspicious: true,
    message: `Você registrou ${reps} repetições nesta série. O planejado é ${plannedReps}. Esse valor parece diferente do planejado.`,
  };
}
