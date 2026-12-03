import { useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import {
  bestSet,
  finishedSessions,
  sessionReps,
  sessionVolume,
  weeklyMuscleGroups,
} from '../lib/stats';
import { formatInt, formatShortDate } from '../lib/utils';
import { Card } from './ui';
import { LoadChart, RepsChart, VolumeChart } from './charts';

type Metric = 'load' | 'sets' | 'reps' | 'volume';

const OPTIONS: { key: Metric; label: string }[] = [
  { key: 'load', label: 'Carga' },
  { key: 'sets', label: 'Séries p/ grupo muscular' },
  { key: 'reps', label: 'Repetições' },
  { key: 'volume', label: 'Volume' },
];

const CHART_SESSIONS = 12;

/** Evolução compacta exibida dentro da aba Conta. */
export function EvolutionCard() {
  const { sessions } = useApp();
  const [metric, setMetric] = useState<Metric>('load');

  const history = useMemo(() => finishedSessions(sessions), [sessions]);

  const points = useMemo(
    () =>
      history
        .slice(0, CHART_SESSIONS)
        .reverse()
        .map((session) => {
          const top = bestSet(session.exercises.flatMap((exercise) => exercise.sets));
          return {
            label: formatShortDate(session.startedAt),
            fullDate: session.startedAt,
            maxWeight: top.weight,
            totalReps: sessionReps(session),
            volume: Math.round(sessionVolume(session)),
          };
        }),
    [history],
  );

  const groups = useMemo(() => weeklyMuscleGroups(sessions).slice(0, 6), [sessions]);

  if (history.length === 0) {
    return (
      <Card className="p-4">
        <p className="text-[12px] leading-relaxed text-neutral-300">
          Ainda não há sessões concluídas. Termine um treino para acompanhar carga, séries, repetições e volume aqui.
        </p>
      </Card>
    );
  }

  const maxLoad = history.reduce(
    (max, session) => Math.max(max, bestSet(session.exercises.flatMap((exercise) => exercise.sets)).weight),
    0,
  );
  const totalReps = history.reduce((acc, session) => acc + sessionReps(session), 0);
  const totalVolume = history.reduce((acc, session) => acc + sessionVolume(session), 0);
  const weekSets = groups.reduce((acc, group) => acc + group.sets, 0);
  const maxGroupSets = groups.reduce((max, group) => Math.max(max, group.sets), 1);

  const headline: Record<Metric, { caption: string; value: string; unit: string }> = {
    load: {
      caption: `Carga máxima · últimas ${Math.min(history.length, CHART_SESSIONS)} sessões`,
      value: maxLoad > 0 ? formatInt(maxLoad) : '—',
      unit: maxLoad > 0 ? 'kg' : '',
    },
    sets: { caption: 'Séries nesta semana por grupo', value: formatInt(weekSets), unit: 'séries' },
    reps: { caption: 'Repetições por sessão', value: formatInt(totalReps), unit: 'reps' },
    volume: {
      caption: `Volume · últimas ${Math.min(history.length, CHART_SESSIONS)} sessões`,
      value: totalVolume >= 1000 ? formatInt(totalVolume / 1000) : formatInt(totalVolume),
      unit: totalVolume >= 1000 ? 't' : 'kg',
    },
  };

  const current = headline[metric];

  return (
    <Card className="p-4">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-500">{current.caption}</p>
          <p className="mt-1 text-[22px] font-bold tracking-[-0.02em] text-white">
            {current.value}
            {current.unit ? (
              <span className="ml-1 text-[11px] font-medium text-neutral-500">{current.unit}</span>
            ) : null}
          </p>
        </div>
        <p className="shrink-0 text-[10px] text-neutral-600">
          {history.length} {history.length === 1 ? 'sessão' : 'sessões'}
        </p>
      </div>

      <div className="mt-2">
        {metric === 'load' ? <LoadChart data={points} height={150} /> : null}
        {metric === 'reps' ? <RepsChart data={points} height={150} /> : null}
        {metric === 'volume' ? <VolumeChart data={points} height={150} /> : null}
        {metric === 'sets' ? (
          groups.length === 0 ? (
            <p className="py-8 text-center text-[12px] text-neutral-500">
              Nenhuma série concluída nesta semana.
            </p>
          ) : (
            <div className="space-y-2 py-2">
              {groups.map((group) => (
                <div key={group.group} className="flex items-center gap-2">
                  <span className="w-[104px] shrink-0 truncate text-[11px] text-neutral-400">{group.group}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                    <span
                      className="block h-full rounded-full bg-lime"
                      style={{ width: `${Math.max(6, (group.sets / maxGroupSets) * 100)}%` }}
                    />
                  </span>
                  <span className="w-6 shrink-0 text-right text-[11px] font-semibold tabular-nums text-white">
                    {group.sets}
                  </span>
                </div>
              ))}
            </div>
          )
        ) : null}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {OPTIONS.map((option) => {
          const active = option.key === metric;
          return (
            <button
              key={option.key}
              type="button"
              aria-pressed={active}
              onClick={() => setMetric(option.key)}
              className={`rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'border-lime/50 bg-lime/12 text-lime'
                  : 'border-white/[0.08] bg-white/[0.03] text-neutral-400 hover:border-white/20 hover:text-white'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
