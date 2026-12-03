import type { Session } from './types';
import { bestSet, finishedSessions, normalizeName } from './stats';

/**
 * Sugestão de progressão de carga (dupla progressão).
 *
 * A regra usa o último treino concluído que registrou o exercício:
 * - todas as séries atingiram o topo da faixa planejada → subir a carga no
 *   menor incremento prático (2,5 kg acima de 20 kg, 2 kg entre 10 e 20 kg,
 *   1 kg abaixo disso);
 * - alguma série ficou abaixo do alvo → manter a carga e buscar as repetições.
 *
 * É apenas uma sugestão exibida durante o treino: nada é alterado
 * automaticamente e o usuário continua livre para registrar outra carga.
 */
export type LoadAdvice = {
  trend: 'increase' | 'hold';
  weight: number;
  reason: string;
};

function loadStep(weight: number): number {
  if (weight >= 20) return 2.5;
  if (weight >= 10) return 2;
  return 1;
}

function roundLoad(value: number): number {
  return Math.round(value * 10) / 10;
}

export function loadAdviceFor(sessions: Session[], exerciseName: string): LoadAdvice | null {
  const key = normalizeName(exerciseName);
  if (!key) return null;

  for (const session of finishedSessions(sessions)) {
    const relevant = session.exercises.filter((exercise) => normalizeName(exercise.name) === key);
    const allSets = relevant.flatMap((exercise) => exercise.sets);
    const sets = allSets.filter((set) => set.done);
    if (sets.length === 0) continue;

    const top = bestSet(sets);
    // Exercício sem carga (peso corporal): não há incremento de peso a sugerir.
    if (top.weight <= 0) return null;

    // Treino deixou série sem concluir: não há como afirmar que o alvo foi
    // fechado, então a sugestão é manter a carga em vez de aumentá-la.
    const pending = allSets.length - sets.length;
    if (pending > 0) {
      return {
        trend: 'hold',
        weight: top.weight,
        reason: `${pending} ${pending === 1 ? 'série' : 'séries'} sem concluir na última vez`,
      };
    }

    const ceiling = Math.max(...sets.map((set) => set.plannedRepsMax ?? set.plannedReps));
    const lowest = Math.min(...sets.map((set) => set.reps));
    if (ceiling <= 0) return null;

    if (lowest >= ceiling) {
      return {
        trend: 'increase',
        weight: roundLoad(top.weight + loadStep(top.weight)),
        reason: `fechou ${ceiling} ${ceiling === 1 ? 'rep' : 'reps'} em todas as séries`,
      };
    }

    const missing = ceiling - lowest;
    return {
      trend: 'hold',
      weight: top.weight,
      reason: `faltaram ${missing} ${missing === 1 ? 'rep' : 'reps'} para ${ceiling}`,
    };
  }

  return null;
}
