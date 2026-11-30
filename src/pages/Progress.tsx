import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BarChart3, Dumbbell, Trophy, TrendingUp } from 'lucide-react';
import { useApp } from '../lib/store';
import {
  exerciseHistory,
  exerciseNames,
  finishedSessions,
  personalRecords,
  sessionSets,
  sessionVolume,
  weeklyMuscleGroupSets,
} from '../lib/stats';
import { formatDate, formatInt, formatShortDate, formatWeight } from '../lib/utils';
import { Button, Card, EmptyState, SectionTitle, Select } from '../components/ui';
import { GroupSetsChart, LoadChart, RepsChart, VolumeChart } from '../components/charts';

const GROUP_COLORS = [
  '#c6f94e',
  '#5fb6ff',
  '#ff9d2f',
  '#a78bfa',
  '#ff6f91',
  '#4ade80',
  '#facc15',
  '#22d3ee',
  '#fb7185',
  '#c084fc',
];

export default function Progress() {
  const { sessions } = useApp();
  const [selected, setSelected] = useState('');
  const names = useMemo(() => exerciseNames(sessions), [sessions]);
  const activeName = names.includes(selected) ? selected : names[0] ?? '';
  const points = useMemo(
    () => (activeName ? exerciseHistory(sessions, activeName) : []),
    [sessions, activeName],
  );
  const records = useMemo(() => personalRecords(sessions), [sessions]);
  const groupSets = useMemo(() => weeklyMuscleGroupSets(sessions), [sessions]);
  const history = finishedSessions(sessions);

  const groupSeries = groupSets.groups.map((name, index) => ({
    name,
    color: GROUP_COLORS[index % GROUP_COLORS.length],
  }));
  const groupChartData = groupSets.weeks.map((week) => ({
    label: week.label,
    fullDate: week.weekStart,
    ...week.counts,
  }));
  const groupRows = groupSets.groups.map((name) => {
    const values = groupSets.weeks.map((week) => week.counts[name] ?? 0);
    const firstIndex = values.findIndex((value) => value > 0);
    let lastIndex = values.length - 1;
    while (lastIndex >= 0 && values[lastIndex] === 0) lastIndex -= 1;
    const total = groupSets.totals[name] ?? 0;
    return {
      name,
      total,
      average: total / Math.max(1, groupSets.weeksTrained),
      first: firstIndex >= 0 ? values[firstIndex] : 0,
      last: lastIndex >= 0 ? values[lastIndex] : 0,
    };
  });
  const groupAverage = groupSets.total / Math.max(1, groupSets.weeksTrained);

  if (history.length === 0) {
    return (
      <div className="animate-fade-up space-y-4">
        <header>
          <h1 className="text-[26px] font-bold tracking-[-0.03em] text-white sm:text-[30px]">Evolução</h1>
          <p className="mt-1 text-[13px] text-neutral-500">Gráficos gerados a partir das suas sessões.</p>
        </header>
        <EmptyState
          icon={<BarChart3 size={26} />}
          title="Sem dados de evolução ainda"
          description="Conclua sua primeira sessão para acompanhar carga, repetições e volume ao longo do tempo."
          action={
            <Link to="/treinos">
              <Button>
                <Dumbbell size={16} /> Ver meus treinos
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const first = points[0];
  const last = points[points.length - 1];
  const bestWeight = points.reduce((max, p) => Math.max(max, p.maxWeight), 0);
  const bestWeightDate = points.find((p) => p.maxWeight === bestWeight)?.date;
  const totalVolume = points.reduce((acc, p) => acc + p.volume, 0);
  const totalReps = points.reduce((acc, p) => acc + p.totalReps, 0);
  const weightDelta = first && last ? last.maxWeight - first.maxWeight : 0;

  const chartData = points.map((point) => ({
    label: formatShortDate(point.date),
    fullDate: point.date,
    maxWeight: point.maxWeight,
    totalReps: point.totalReps,
    volume: Math.round(point.volume),
  }));

  return (
    <div className="animate-fade-up space-y-5">
      <header>
        <h1 className="text-[26px] font-bold tracking-[-0.03em] text-white sm:text-[30px]">Evolução</h1>
        <p className="mt-1 text-[13px] text-neutral-500">
          {history.length} {history.length === 1 ? 'sessão analisada' : 'sessões analisadas'} ·{' '}
          {records.length} {records.length === 1 ? 'exercício' : 'exercícios'} registrados
        </p>
      </header>

      {names.length === 0 ? (
        <Card className="p-6 text-center text-sm text-neutral-400">
          Nenhum exercício concluído nas sessões salvas. Registre séries no treino para ver a evolução.
        </Card>
      ) : (
        <>
          <Card className="p-4">
            <label htmlFor="exercise-select" className="mb-2 block text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-500">
              Exercício
            </label>
            <Select
              id="exercise-select"
              value={activeName}
              onChange={(event) => setSelected(event.target.value)}
            >
              {names.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>

            {points.length === 0 ? (
              <p className="mt-4 text-[12px] text-neutral-500">
                Este exercício ainda não tem séries concluídas registradas.
              </p>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <ProgressStat
                    label="Maior carga"
                    value={bestWeight > 0 ? formatWeight(bestWeight) : '—'}
                    hint={bestWeightDate ? formatShortDate(bestWeightDate) : 'sem carga'}
                    highlight
                  />
                  <ProgressStat
                    label="Sessões"
                    value={String(points.length)}
                    hint="com este exercício"
                  />
                  <ProgressStat label="Reps totais" value={formatInt(totalReps)} hint="executadas" />
                  <ProgressStat label="Volume total" value={`${formatInt(totalVolume)} kg`} hint="carga × reps" />
                </div>

                {first && last && points.length > 1 ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.06] bg-ink-900/60 px-3 py-2.5 text-[12px]">
                    <span className="flex items-center gap-1.5 font-medium text-neutral-300">
                      <TrendingUp size={13} className="text-lime" /> Desde a primeira sessão:
                    </span>
                    <span
                      className={`font-semibold tabular-nums ${weightDelta > 0 ? 'text-lime' : weightDelta < 0 ? 'text-orange-300' : 'text-neutral-400'}`}
                    >
                      {weightDelta > 0 ? '+' : ''}
                      {Math.round(weightDelta * 10) / 10} kg
                    </span>
                    <span className="text-neutral-600">·</span>
                    <span className="text-neutral-400">
                      última: {formatWeight(last.maxWeight)} × {last.topReps} em {formatDate(last.date)}
                    </span>
                  </div>
                ) : null}
              </>
            )}
          </Card>

          <section>
            <SectionTitle
              action={
                <span className="text-[11px] text-neutral-500">
                  {groupSets.weeks.length} {groupSets.weeks.length === 1 ? 'semana' : 'semanas'}
                </span>
              }
            >
              Séries por grupo muscular
            </SectionTitle>
            <Card className="p-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.12em] text-neutral-500">
                    Desde {formatShortDate(groupSets.weeks[0]?.weekStart ?? Date.now())}
                  </p>
                  <p className="mt-1 text-2xl font-bold tracking-[-0.02em] text-white">
                    {groupSets.total}
                    <span className="ml-1 text-[12px] font-medium text-neutral-500">séries</span>
                  </p>
                </div>
                <div className="text-right text-[11px] leading-relaxed text-neutral-500">
                  <p>
                    {groupSets.weeksTrained}{' '}
                    {groupSets.weeksTrained === 1 ? 'semana com treino' : 'semanas com treino'}
                  </p>
                  <p>
                    média {Math.round(groupAverage * 10) / 10}{' '}
                    {groupAverage === 1 ? 'série/semana' : 'séries/semana'}
                  </p>
                </div>
              </div>

              <div className="mt-3">
                <GroupSetsChart data={groupChartData} groups={groupSeries} />
              </div>

              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1.5">
                {groupSeries.map((group) => (
                  <span key={group.name} className="flex items-center gap-1.5 text-[10px] text-neutral-400">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: group.color }} />
                    {group.name}
                  </span>
                ))}
              </div>
            </Card>
          </section>

          <section>
            <SectionTitle
              action={<span className="text-[11px] text-neutral-500">1ª × última semana</span>}
            >
              Comparação por grupo
            </SectionTitle>
            <Card className="overflow-hidden">
              <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 border-b border-white/[0.06] px-4 py-2 text-[9px] font-semibold uppercase tracking-[0.1em] text-neutral-600">
                <span>Grupo</span>
                <span className="text-right">Total</span>
                <span className="w-10 text-right">Média</span>
                <span className="w-16 text-right">Início→fim</span>
              </div>
              <div className="divide-y divide-white/[0.04]">
                {groupRows.map((row) => (
                  <div
                    key={row.name}
                    className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-2 px-4 py-2.5 text-[12px]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: groupSeries.find((g) => g.name === row.name)?.color }}
                      />
                      <span className="truncate text-neutral-200">{row.name}</span>
                    </span>
                    <span className="text-right font-semibold tabular-nums text-white">{row.total}</span>
                    <span className="w-10 text-right tabular-nums text-neutral-400">
                      {Math.round(row.average * 10) / 10}
                    </span>
                    <span className="w-16 text-right tabular-nums text-neutral-500">
                      {row.first} → {row.last}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
            <p className="mt-1.5 px-1 text-[10px] text-neutral-600">
              Séries efetivas concluídas por semana. A média considera apenas semanas com treino.
            </p>
          </section>

          {points.length > 0 ? (
            <>
              <section>
                <SectionTitle action={<span className="text-[11px] text-neutral-500">máx. por sessão</span>}>
                  Evolução de carga
                </SectionTitle>
                <Card className="px-1 py-3 sm:px-3">
                  <LoadChart data={chartData} />
                </Card>
              </section>

              <div className="grid gap-4 lg:grid-cols-2">
                <section>
                  <SectionTitle>Repetições por sessão</SectionTitle>
                  <Card className="px-1 py-3 sm:px-3">
                    <RepsChart data={chartData} />
                  </Card>
                </section>
                <section>
                  <SectionTitle>Volume por sessão</SectionTitle>
                  <Card className="px-1 py-3 sm:px-3">
                    <VolumeChart data={chartData} />
                  </Card>
                </section>
              </div>

              <section>
                <SectionTitle>Histórico de cargas</SectionTitle>
                <Card className="overflow-hidden">
                  <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 border-b border-white/[0.06] px-4 py-2 text-[9px] font-semibold uppercase tracking-[0.1em] text-neutral-600">
                    <span>Data</span>
                    <span className="text-right">Carga máx.</span>
                    <span className="text-right">Reps</span>
                    <span className="text-right">Volume</span>
                  </div>
                  <div className="divide-y divide-white/[0.04]">
                    {points
                      .slice()
                      .reverse()
                      .map((point) => (
                        <Link
                          key={point.sessionId}
                          to={`/historico/${point.sessionId}`}
                          className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-2 px-4 py-2.5 text-[12px] transition-colors hover:bg-white/[0.03]"
                        >
                          <span className="text-neutral-300">{formatShortDate(point.date)}</span>
                          <span className="text-right font-semibold tabular-nums text-white">
                            {point.maxWeight > 0 ? formatWeight(point.maxWeight) : '—'}
                          </span>
                          <span className="w-10 text-right tabular-nums text-neutral-400">{point.topReps}</span>
                          <span className="w-16 text-right tabular-nums text-neutral-500">
                            {formatInt(point.volume)} kg
                          </span>
                        </Link>
                      ))}
                  </div>
                </Card>
              </section>
            </>
          ) : null}
        </>
      )}

      <section>
        <SectionTitle>Recordes pessoais</SectionTitle>
        {records.length === 0 ? (
          <Card className="p-5 text-[12px] text-neutral-500">Registre cargas nas séries para gerar recordes.</Card>
        ) : (
          <Card className="divide-y divide-white/[0.04] overflow-hidden">
            {records.map((record) => (
              <Link
                key={record.exercise}
                to={`/historico/${record.sessionId}`}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03]"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-lime/10 text-lime">
                  <Trophy size={14} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-white">{record.exercise}</span>
                  <span className="block text-[10px] text-neutral-500">{formatDate(record.date)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[13px] font-semibold tabular-nums text-white">
                    {formatWeight(record.weight)}
                  </span>
                  <span className="block text-[10px] text-neutral-500">{record.reps} reps</span>
                </span>
              </Link>
            ))}
          </Card>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.06] bg-ink-900/50 px-4 py-3 text-[12px] text-neutral-400">
        <span>
          {history.reduce((acc, s) => acc + sessionSets(s), 0)} séries em {history.length} sessões
        </span>
        <span className="flex items-center gap-1 text-lime">
          {formatInt(history.reduce((acc, s) => acc + sessionVolume(s), 0))} kg levantados
          <ArrowUpRight size={13} />
        </span>
      </div>

      <p className="px-1 text-[10px] text-neutral-600">
        Dica: abra uma sessão no histórico para comparar cada exercício com a sessão anterior.
      </p>
    </div>
  );
}

function ProgressStat({
  label,
  value,
  hint,
  highlight = false,
}: {
  label: string;
  value: string;
  hint?: string;
  highlight?: boolean;
}) {
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${highlight ? 'border-lime/20 bg-lime/[0.05]' : 'border-white/[0.06] bg-ink-900/60'}`}>
      <p className="text-[10px] uppercase tracking-[0.08em] text-neutral-500">{label}</p>
      <p className={`mt-0.5 text-[16px] font-semibold tabular-nums ${highlight ? 'text-lime' : 'text-white'}`}>{value}</p>
      {hint ? <p className="text-[10px] text-neutral-600">{hint}</p> : null}
    </div>
  );
}
