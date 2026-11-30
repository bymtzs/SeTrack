import type { WarmupBasis } from './types';
import { maxSetWeight, warmupLoad } from './utils';

/** Nomenclatura única das séries de reconhecimento em todo o app. */
export const WARMUP_BASIS_LABEL: Record<WarmupBasis, string> = {
  work: 'Carga de trabalho',
  '1rm': '1RM',
};

/** Descrição dinâmica exibida abaixo da seleção de referência. */
export const WARMUP_BASIS_DESCRIPTION: Record<WarmupBasis, string> = {
  work: 'Calculando com base no peso planejado para suas séries principais.',
  '1rm': 'Calculando com base na sua repetição máxima.',
};

/** Peso planejado para as séries principais de um exercício. */
export function setsWorkWeight(sets: { weight: number }[]): number {
  return maxSetWeight(sets);
}

/**
 * Valor da referência ativa em kg.
 * `null` quando ausente ou inválida — nesse caso nenhum cálculo deve ser exibido.
 */
export function warmupReferenceValue(
  basis: WarmupBasis,
  refs: { workWeight?: number; oneRepMax?: number },
): number | null {
  const raw = basis === '1rm' ? refs.oneRepMax : refs.workWeight;
  if (raw === undefined || raw === null || !Number.isFinite(raw) || raw <= 0) return null;
  return raw;
}

/**
 * Carga calculada de uma série de reconhecimento:
 * referência × percentual ÷ 100, arredondada para o meio quilo mais próximo.
 */
export function warmupCalculatedLoad(
  basis: WarmupBasis,
  refs: { workWeight?: number; oneRepMax?: number },
  percent: number,
): number | null {
  const reference = warmupReferenceValue(basis, refs);
  if (reference === null) return null;
  return warmupLoad(reference, percent);
}
