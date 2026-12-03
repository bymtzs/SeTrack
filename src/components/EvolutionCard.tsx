import { useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import {
  bestSet,
  exerciseHistory,
  exerciseNames,
  finishedSessions,
  sessionReps,
  sessionVolume,
  weeklyMuscleGroups,
} from '../lib/stats';
import { formatInt, formatMonth, formatMonthShort, formatShortDate, formatWeight } from '../lib/utils';
import { Card, Select } from './ui';
import { LoadChart, RepsChart, VolumeChart } from './charts';

type Metric = 'load' | 'sets' | 'reps' | 'volume';
type Period = '3m' | '1y' | 'all';

const OPTIONS: { key: Metric; label: string }[] = [
  { key: 'load', label: 'Carga' },
  { key: 'sets', label: 'Séries p/ grupo muscular' },
  { key: 'reps', label: 'Repetições' },
  { key: 'volume', label: 'Volume' },
];

const PERIODS: { key: Period; label: string; aria: string; compareLabel: string; days: number | null }[] = [
  { key: '3m', label: '3 meses', aria: 'Últimos 3 meses', compareLabel: '3 meses anteriores', days: 90 },
  { key: '1y', label: '1 ano', aria: 'Último 1 ano', compareLabel: '1 ano anterior', days: 365 },
  { key: 'all', label: 'Desde o início', aria: 'Desde o início', compareLabel: 'período anterior', days: null },
];

type ChartPoint = {
  label: string;
  /** Texto completo usado no tooltip. */
  labelFull?: string;
  fullDate: number;
  maxWeight: number;
  totalReps: number;
  volume: number;
};

/** Evolução compacta exibida dentro da aba Conta. */
export function EvolutionCard() {
  const { sessions } = useApp();
  const [metric, setMetric] = useState<Metric>('load');
  const [period, setPeriod] = useState<Period>('3m');
  const [exercise, setExercise] = useState('');

  const history = useMemo(() => finishedSessions(sessions), [sessions]);
  const names = useMemo(() => exerciseNames(sessions), [sessions]);
  const activeName = names.includes(exercise) ? exercise : '';

  const allPoints = useMemo<ChartPoint[]>(
    () =>
      history
        .slice()
        .reverse()
        .map((session) => {
          const top = bestSet(session.exercises.flatMap((item) => item.sets));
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

  const exercisePoints = useMemo(
    () => (activeName ? exerciseHistory(sessions, activeName) : []),
    [sessions, activeName],
  );

  const basePoints = useMemo<ChartPoint[]>(
    () =>
      activeName
        ? exercisePoints.map((point) => ({
            label: formatShortDate(point.date),
            fullDate: point.date,
            maxWeight: point.maxWeight,
            totalReps: point.totalReps,
            volume: Math.round(point.volume),
          }))
        : allPoints,
    [activeName, exercisePoints, allPoints],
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

  const periodInfo = PERIODS.find((item) => item.key === period) ?? PERIODS[0];
  const now = Date.now();
  const earliest = basePoints[0]?.fullDate ?? now;
  const windowMs = periodInfo.days ? periodInfo.days * 86400000 : Math.max(now - earliest, 86400000);
  const windowStart = periodInfo.days ? now - windowMs : 0;
  const previousStart = windowStart - windowMs;

  const windowSessions = basePoints.filter((point) => point.fullDate >= windowStart);
  const previousPoints = basePoints.filter(
    (point) => point.fullDate >= previousStart && point.fullDate < windowStart,
  );

  // Agrupa as sessões por mês: períodos longos ficam legíveis e o eixo do
  // gráfico mostra os meses ("set/25").
  const monthly = new Map<string, ChartPoint>();
  for (const session of windowSessions) {
    const date = new Date(session.fullDate);
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    const monthStart = new Date(date.getFullYear(), date.getMonth(), 1).getTime();
    const entry = monthly.get(key);
    if (entry) {
      entry.maxWeight = Math.max(entry.maxWeight, session.maxWeight);
      entry.totalReps += session.totalReps;
      entry.volume += session.volume;
    } else {
      monthly.set(key, {
        label: formatMonthShort(monthStart),
        labelFull: formatMonth(monthStart),
        fullDate: monthStart,
        maxWeight: session.maxWeight,
        totalReps: session.totalReps,
        volume: session.volume,
      });
    }
  }
  const points = Array.from(monthly.values());

  const sum = (list: ChartPoint[], key: 'totalReps' | 'volume') =>
    list.reduce((acc, point) => acc + point[key], 0);
  const peak = (list: ChartPoint[]) => list.reduce((max, point) => Math.max(max, point.maxWeight), 0);

  const metricValue = (list: ChartPoint[]) =>
    metric === 'load' ? peak(list) : metric === 'reps' ? sum(list, 'totalReps') : sum(list, 'volume');

  const currentValue = metricValue(windowSessions);
  const previousValue = metricValue(previousPoints);
  const change = previousValue > 0 ? currentValue - previousValue : null;

  const comparison =
    metric === 'sets' || windowSessions.length === 0
      ? null
      : change === null
        ? 'Sem período anterior para comparar'
        : metric === 'load'
          ? `vs. ${periodInfo.compareLabel}: ${change >= 0 ? '+' : '−'}${formatWeight(Math.abs(change))}`
          : `vs. ${periodInfo.compareLabel}: ${change >= 0 ? '+' : '−'}${Math.abs(Math.round((change / previousValue) * 100))}%`;

  const scopedSessions = windowSessions.length;
  const maxLoad = metric === 'load' ? currentValue : peak(windowSessions);
  const totalReps = metric === 'reps' ? currentValue : sum(windowSessions, 'totalReps');
  const totalVolume = metric === 'volume' ? currentValue : sum(windowSessions, 'volume');

  const weekSets = groups.reduce((acc, group) => acc + group.sets, 0);
  const maxGroupSets = groups.reduce((max, group) => Math.max(max, group.sets), 1);

  const headline: Record<Metric, { caption: string; value: string; unit: string }> = {
    load: {
      caption: 'Carga máxima por sessão',
      value:
        maxLoad > 0
          ? Number.isInteger(maxLoad)
            ? formatInt(maxLoad)
            : maxLoad.toFixed(1).replace('.', ',')
          : '—',
      unit: maxLoad > 0 ? 'kg' : '',
    },
    sets: { caption: 'Séries nesta semana por grupo', value: formatInt(weekSets), unit: 'séries' },
    reps: { caption: 'Repetições por sessão', value: formatInt(totalReps), unit: 'reps' },
    volume: {
      caption: 'Volume por sessão',
      value: totalVolume >= 10000 ? formatInt(totalVolume / 1000) : formatInt(totalVolume),
      unit: totalVolume >= 10000 ? 't' : 'kg',
    },
  };

  const current = headline[metric];
  const emptyWindow = windowSessions.length === 0;

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor="evolution-exercise"
          className="text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-500"
        >
          Exercício
        </label>
        <span className="shrink-0 text-[10px] text-neutral-600">
          {scopedSessions} {scopedSessions === 1 ? 'sessão' : 'sessões'}
        </span>
      </div>
      <Select
        id="evolution-exercise"
        value={activeName}
        onChange={(event) => setExercise(event.target.value)}
        disabled={names.length === 0}
        className="mt-2 h-10 text-[13px]"
      >
        <option value="">Todos os exercícios</option>
        {names.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </Select>

      {metric !== 'sets' ? (
        <div className="mt-2 flex gap-1.5">
          {PERIODS.map((item) => {
            const isActive = item.key === period;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={isActive}
                aria-label={item.aria}
                onClick={() => setPeriod(item.key)}
                className={`rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors ${
                  isActive
                    ? 'border-lime/50 bg-lime/12 text-lime'
                    : 'border-white/[0.08] bg-white/[0.03] text-neutral-400 hover:border-white/20 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-500">{current.caption}</p>
          <p className="mt-1 text-[22px] font-bold tracking-[-0.02em] text-white">
            {current.value}
            {current.unit ? (
              <span className="ml-1 text-[11px] font-medium text-neutral-500">{current.unit}</span>
            ) : null}
          </p>
          {comparison ? (
            <p className="mt-0.5 text-[10px] leading-snug text-neutral-500">{comparison}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-1">
        {emptyWindow ? (
          <p className="py-8 text-center text-[12px] text-neutral-500">
            Nenhuma sessão {activeName ? 'com este exercício ' : ''}neste período.
          </p>
        ) : metric === 'load' ? (
          <LoadChart data={points} height={150} />
        ) : null}
        {!emptyWindow && metric === 'reps' ? <RepsChart data={points} height={150} /> : null}
        {!emptyWindow && metric === 'volume' ? <VolumeChart data={points} height={150} /> : null}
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
