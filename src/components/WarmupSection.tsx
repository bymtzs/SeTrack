import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Copy, Flame, Info, Plus, Trash2 } from 'lucide-react';
import type { WarmupBasis, WarmupPlan } from '../lib/types';
import { newWarmup, nextWarmupPercent } from '../lib/factories';
import {
  WARMUP_BASIS_DESCRIPTION,
  WARMUP_BASIS_LABEL,
  WARMUP_EXPLANATION,
  warmupCalculatedLoad,
  warmupReferenceValue,
} from '../lib/warmup';
import { clamp, formatPercent, formatWeight } from '../lib/utils';
import { Button, Field, NumberStepper } from './ui';
import { RestTimeField } from './WheelPicker';

const TIPS: Record<WarmupBasis, { title: string; body: ReactNode }> = {
  work: {
    title: 'O que é carga de trabalho?',
    body: (
      <>
                    <p>
          É o peso que você pretende utilizar nas suas séries principais (séries efetivas) deste
          exercício. As séries de reconhecimento (aquecimento) serão calculadas como uma porcentagem
          desse peso.
        </p>
        <p className="mt-2 font-medium text-neutral-300">Exemplo — carga de trabalho de 80 kg</p>
        <ul className="mt-0.5 space-y-0.5 tabular-nums">
          <li>40% = 32 kg</li>
          <li>60% = 48 kg</li>
          <li>80% = 64 kg</li>
        </ul>
        <p className="mt-2">Fórmula: carga de trabalho × percentual ÷ 100.</p>
        <p className="mt-2">
          <span className="font-medium text-neutral-300">Importante:</span> informe o peso planejado
          para as séries principais, e não seu peso corporal ou o peso máximo que consegue levantar.
        </p>
      </>
    ),
  },
  '1rm': {
    title: 'O que é 1RM?',
    body: (
      <>
        <p>
          1RM significa uma repetição máxima. É a maior carga que você consegue levantar uma única vez
          em determinado exercício, mantendo a técnica adequada. O valor pode ser conhecido por uma
          avaliação anterior ou estimado por um método apropriado.
        </p>
        <p className="mt-2 font-medium text-neutral-300">Exemplo — 1RM de 100 kg</p>
        <ul className="mt-0.5 space-y-0.5 tabular-nums">
          <li>40% = 40 kg</li>
          <li>60% = 60 kg</li>
          <li>80% = 80 kg</li>
        </ul>
        <p className="mt-2">Fórmula: 1RM × percentual ÷ 100.</p>
        <p className="mt-2 font-medium text-neutral-300">Importante:</p>
        <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
          <li>Não confunda 1RM com a carga utilizada normalmente no treino.</li>
          <li>
            Não tente descobrir seu 1RM levantando uma carga máxima sem orientação e supervisão
            adequadas.
          </li>
          <li>Uma estimativa não é necessariamente igual ao valor medido.</li>
          <li>O 1RM pode mudar conforme sua evolução e condição física.</li>
        </ul>
      </>
    ),
  },
};

/**
 * Editor único das séries de reconhecimento.
 * Usado no modal "Adicionar exercício" e no exercício já criado, garantindo
 * a mesma interface, os mesmos cálculos e o mesmo comportamento de descanso.
 */
export function WarmupSection({
  warmups,
  onChange,
  basis,
  onBasisChange,
  workWeight,
  oneRepMax,
  onOneRepMaxChange,
  defaultRestSec,
  onCopyFromWorkout,
}: {
  warmups: WarmupPlan[];
  onChange: (warmups: WarmupPlan[]) => void;
  basis: WarmupBasis;
  onBasisChange: (basis: WarmupBasis) => void;
  /** Peso planejado para as séries principais do exercício. */
  workWeight: number;
  oneRepMax?: number;
  onOneRepMaxChange: (value: number | undefined) => void;
  /** Descanso padrão usado nas novas séries de reconhecimento. */
  defaultRestSec: number;
  onCopyFromWorkout?: () => void;
}) {
  const [tipOpen, setTipOpen] = useState<WarmupBasis | null>(null);
  const referenceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tipOpen) return;
    const closeOnOutside = (event: Event) => {
      if (referenceRef.current && !referenceRef.current.contains(event.target as Node)) {
        setTipOpen(null);
      }
    };
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, [tipOpen]);

  const reference = warmupReferenceValue(basis, { workWeight, oneRepMax });

  const updateWarmup = (id: string, patch: Partial<WarmupPlan>) => {
    onChange(warmups.map((warmup) => (warmup.id === id ? { ...warmup, ...patch } : warmup)));
  };

  const removeWarmup = (id: string) => {
    onChange(warmups.filter((warmup) => warmup.id !== id));
  };

  const moveWarmup = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= warmups.length) return;
    const next = [...warmups];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const addWarmup = () => {
    onChange([...warmups, newWarmup(nextWarmupPercent(warmups), 10, defaultRestSec)]);
  };

  const basisButton = (option: WarmupBasis, label: string) => (
    <div className="flex items-center rounded-md">
      <button
        type="button"
        aria-pressed={basis === option}
        onClick={() => {
          setTipOpen(null);
          onBasisChange(option);
        }}
        className={`rounded-md px-2 py-1 text-[10px] font-semibold transition-colors ${
          basis === option ? 'bg-lime/15 text-lime' : 'text-neutral-400 hover:text-white'
        }`}
      >
        {label}
      </button>
      <button
        type="button"
        aria-label={`O que é ${label}?`}
        aria-expanded={tipOpen === option}
        aria-controls={`warmup-tip-${option}`}
        onClick={() => setTipOpen((current) => (current === option ? null : option))}
        className={`ml-0.5 grid h-6 w-6 place-items-center rounded-md transition-colors hover:bg-white/[0.06] hover:text-white ${
          tipOpen === option ? 'text-lime' : 'text-neutral-500'
        }`}
      >
        <Info size={12} />
      </button>
    </div>
  );

  return (
    <div className="rounded-2xl border border-amber-400/15 bg-amber-400/[0.04] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/12 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-amber-300">
          <Flame size={10} /> Séries de reconhecimento
        </span>
        <span className="text-[10px] tabular-nums text-neutral-500">
          {warmups.length} {warmups.length === 1 ? 'série' : 'séries'} · aquecimento
        </span>
      </div>

      <p className="mt-1.5 text-[10px] leading-relaxed text-neutral-500">{WARMUP_EXPLANATION}</p>

      <div ref={referenceRef} className="mt-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] uppercase tracking-[0.1em] text-neutral-500">Referência</span>
          <div className="flex items-center rounded-lg border border-white/[0.08] bg-ink-900/70 p-0.5">
            {basisButton('work', WARMUP_BASIS_LABEL.work)}
            <span className="mx-0.5 h-4 w-px bg-white/[0.08]" aria-hidden="true" />
            {basisButton('1rm', WARMUP_BASIS_LABEL['1rm'])}
          </div>
        </div>

        <p className="mt-1.5 text-[10px] leading-relaxed text-neutral-500">
          {WARMUP_BASIS_DESCRIPTION[basis]}
        </p>
        <p
          className={`text-[10px] tabular-nums ${
            reference === null ? 'text-amber-300/90' : 'text-neutral-400'
          }`}
        >
          {reference !== null
            ? `Referência: ${formatWeight(reference)}`
            : basis === '1rm'
              ? '1RM não informado — sem cálculo até preencher.'
              : 'Carga de trabalho não definida — sem cálculo até definir a carga das séries.'}
        </p>

        {tipOpen ? (
          <div
            id={`warmup-tip-${tipOpen}`}
            role="note"
            className="mt-2 rounded-xl border border-white/[0.08] bg-ink-900/90 p-2.5 text-[11px] leading-relaxed text-neutral-400"
          >
            <p className="mb-1 text-[11px] font-semibold text-white">{TIPS[tipOpen].title}</p>
            {TIPS[tipOpen].body}
          </div>
        ) : null}
      </div>

      {basis === '1rm' ? (
        <div className="mt-2 max-w-[280px]">
          <Field label="1RM do exercício (opcional)">
            <OneRepMaxField value={oneRepMax} onChange={onOneRepMaxChange} />
          </Field>
        </div>
      ) : null}

      {warmups.length > 0 ? (
        <div className="mt-2 space-y-2">
          {warmups.map((warmup, index) => {
            const load = warmupCalculatedLoad(basis, { workWeight, oneRepMax }, warmup.percent);
            return (
              <div key={warmup.id} className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-300/80">
                    Série {index + 1}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={`Mover série de reconhecimento ${index + 1} para cima`}
                      disabled={index === 0}
                      onClick={() => moveWarmup(index, -1)}
                      className="grid h-7 w-7 place-items-center rounded-md text-neutral-500 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Mover série de reconhecimento ${index + 1} para baixo`}
                      disabled={index === warmups.length - 1}
                      onClick={() => moveWarmup(index, 1)}
                      className="grid h-7 w-7 place-items-center rounded-md text-neutral-500 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remover série de reconhecimento ${index + 1}`}
                      onClick={() => removeWarmup(warmup.id)}
                      className="grid h-7 w-7 place-items-center rounded-md text-neutral-500 hover:bg-red-500/10 hover:text-red-300"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <div>
                    <span className="mb-1 block text-[10px] text-neutral-500">Percentual</span>
                    <NumberStepper
                      compact
                      value={warmup.percent}
                      onChange={(value) => updateWarmup(warmup.id, { percent: value })}
                      min={10}
                      max={100}
                      step={5}
                      suffix="%"
                      label={`percentual da série de reconhecimento ${index + 1}`}
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-[10px] text-neutral-500">Repetições</span>
                    <NumberStepper
                      compact
                      value={warmup.reps}
                      onChange={(value) => updateWarmup(warmup.id, { reps: value })}
                      min={1}
                      max={100}
                      suffix="rep"
                      label={`repetições da série de reconhecimento ${index + 1}`}
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-[10px] text-neutral-500">Carga calculada</span>
                    <div
                      className={`flex h-10 items-center justify-center rounded-xl border text-[12px] font-semibold tabular-nums ${
                        load === null
                          ? 'border-white/[0.08] bg-ink-900/60 text-neutral-500'
                          : 'border-lime/20 bg-lime/[0.06] text-lime'
                      }`}
                    >
                      {load === null ? '—' : formatWeight(load)}
                    </div>
                  </div>
                  <div>
                    <span className="mb-1 block text-[10px] text-neutral-500">Descanso</span>
                    <RestTimeField
                      compact
                      value={warmup.restSec}
                      onChange={(value) => updateWarmup(warmup.id, { restSec: value })}
                      label={`Descanso da série de reconhecimento ${index + 1}`}
                    />
                  </div>
                </div>

                <p className="mt-1.5 px-0.5 text-[10px] leading-relaxed tabular-nums text-neutral-500">
                  {reference === null || load === null
                    ? `Informe ${
                        basis === '1rm' ? 'o 1RM' : 'a carga de trabalho'
                      } para ver a carga calculada.`
                    : `${formatPercent(warmup.percent)} de ${
                        WARMUP_BASIS_LABEL[basis]
                      } (${formatWeight(reference)}) = ${formatWeight(load)}`}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-2 text-[11px] leading-relaxed text-neutral-500">
          Nenhuma série de reconhecimento. Adicione percentuais (ex: 40%, 60%, 80%) para aquecer antes
          das séries efetivas — são as suas séries de aquecimento.
        </p>
      )}

      <div className="mt-2 flex flex-wrap gap-1.5">
        <Button variant="add" size="sm" onClick={addWarmup}>
          <Plus size={13} /> Adicionar série de reconhecimento
        </Button>
        {onCopyFromWorkout ? (
          <Button variant="secondary" size="sm" onClick={onCopyFromWorkout}>
            <Copy size={13} /> Copiar de outro treino
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Campo de 1RM opcional: começa vazio (sem 0 kg como referência válida),
 * aceita decimais e mantém os botões de incremento.
 */
function OneRepMaxField({
  value,
  onChange,
}: {
  value?: number;
  onChange: (value: number | undefined) => void;
}) {
  const safe = value !== undefined && Number.isFinite(value) && value > 0 ? value : undefined;
  const display = (number: number) => String(number).replace('.', ',');
  const [draft, setDraft] = useState(safe !== undefined ? display(safe) : '');
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setDraft(safe !== undefined ? display(safe) : '');
  }, [safe]);

  const commit = (raw: string) => {
    const normalized = raw.replace(',', '.').trim();
    if (normalized === '') {
      onChange(undefined);
      setDraft('');
      return;
    }
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      onChange(undefined);
      setDraft('');
      return;
    }
    const next = clamp(Math.round(parsed * 100) / 100, 0.01, 1000);
    onChange(next);
    setDraft(display(next));
  };

  const bump = (delta: number) => {
    const base = safe ?? 0;
    const next = clamp(Math.round((base + delta) * 100) / 100, 2.5, 1000);
    onChange(next);
    setDraft(display(next));
  };

  const buttonClass =
    'grid h-10 w-8 shrink-0 place-items-center rounded-xl border border-white/[0.07] bg-ink-800 text-neutral-300 transition-colors active:bg-ink-700 disabled:opacity-40';

  return (
    <div className="flex min-w-0 items-center gap-1">
      <button
        type="button"
        aria-label="Diminuir 1RM do exercício"
        onClick={() => bump(-2.5)}
        disabled={safe === undefined}
        className={buttonClass}
      >
        <span className="text-[15px] leading-none">−</span>
      </button>
      <label className="relative flex h-10 min-w-0 flex-1 items-center rounded-xl border border-white/[0.08] bg-ink-900/80 transition-colors focus-within:border-lime/60 focus-within:ring-2 focus-within:ring-lime/15">
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          aria-label="1RM do exercício"
          placeholder="Informe seu 1RM"
          value={draft}
          onFocus={() => {
            focused.current = true;
          }}
          onBlur={() => {
            focused.current = false;
            commit(draft);
          }}
          onChange={(event) => {
            const raw = event.target.value.replace(/[^0-9.,]/g, '');
            setDraft(raw);
            const parsed = Number(raw.replace(',', '.'));
            if (raw === '') onChange(undefined);
            else if (Number.isFinite(parsed) && parsed > 0 && parsed <= 1000) onChange(parsed);
          }}
          className="h-full w-full min-w-0 rounded-xl bg-transparent px-2.5 pr-8 text-[13px] font-semibold tabular-nums text-white placeholder:text-[11px] placeholder:font-normal placeholder:text-neutral-600 focus:outline-none"
        />
        <span className="pointer-events-none absolute right-2.5 text-[10px] font-medium uppercase tracking-[0.08em] text-neutral-500">
          kg
        </span>
      </label>
      <button
        type="button"
        aria-label="Aumentar 1RM do exercício"
        onClick={() => bump(2.5)}
        className={buttonClass}
      >
        <Plus size={15} strokeWidth={2.4} />
      </button>
    </div>
  );
}
