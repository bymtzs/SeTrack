import { Fragment, useMemo } from 'react';
import { Info, Layers } from 'lucide-react';
import { useApp } from '../lib/store';
import { weeklyMuscleGroupSets } from '../lib/stats';
import { Card } from './ui';

const MAX_WEEKS = 6;
const RECENT_WEEKS = 3;

/**
 * Séries efetivas por grupo muscular ao longo das semanas, com destaque para o
 * grupo que recebeu menos séries nas últimas semanas — sem prescrever treino.
 */
export function MuscleBalanceCard() {
  const { sessions } = useApp();
  const data = useMemo(() => weeklyMuscleGroupSets(sessions), [sessions]);

  if (data.weeks.length === 0 || data.groups.length === 0) return null;

  const weeks = data.weeks.slice(-MAX_WEEKS);
  const rows = data.groups
    .map((group) => {
      const cells = weeks.map((week) => week.counts[group] ?? 0);
      return {
        group,
        cells,
        period: cells.reduce((acc, value) => acc + value, 0),
        recent: cells.slice(-RECENT_WEEKS).reduce((acc, value) => acc + value, 0),
      };
    })
    .sort((a, b) => b.recent - a.recent || b.period - a.period);

  const maxCell = rows.reduce((max, row) => Math.max(max, ...row.cells), 0) || 1;
  const maxRecent = rows[0].recent;
  const neglected = rows[rows.length - 1];
  const allEqual = rows.every((row) => row.recent === maxRecent);

  const message =
    maxRecent === 0
      ? 'Sem séries registradas nas últimas 3 semanas.'
      : allEqual && rows.length > 1
        ? 'Todos os grupos com o mesmo número de séries nas últimas 3 semanas.'
        : `Menos séries: ${neglected.group} · ${neglected.recent} nas últimas 3 semanas`;

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-500">
            Equilíbrio por grupo
          </p>
          <p className="mt-0.5 text-[10px] text-neutral-600">
            Séries efetivas por semana · últimas {weeks.length} semanas
          </p>
        </div>
        <Layers size={14} className="mt-0.5 shrink-0 text-lime" />
      </div>

      <div
        className="mt-3 grid gap-y-1"
        style={{ gridTemplateColumns: `minmax(64px, 1.1fr) repeat(${weeks.length}, minmax(0, 1fr))` }}
      >
        <span aria-hidden="true" />
        {weeks.map((week, index) => (
          <span
            key={week.weekStart}
            className={`text-center text-[9px] tabular-nums ${
              index === weeks.length - 1 ? 'font-semibold text-lime' : 'text-neutral-600'
            }`}
          >
            {week.label}
          </span>
        ))}

        {rows.map((row) => (
          <Fragment key={row.group}>
            <span className="truncate pr-1.5 text-[11px] leading-6 text-neutral-300">{row.group}</span>
            {row.cells.map((value, index) => (
              <span
                key={`${row.group}-${weeks[index].weekStart}`}
                title={`${row.group} · semana de ${weeks[index].label}: ${value} ${
                  value === 1 ? 'série' : 'séries'
                }`}
                className={`mx-0.5 grid h-6 place-items-center rounded-md text-[10px] font-semibold tabular-nums ${
                  value === 0 ? 'bg-white/[0.03] text-neutral-700' : 'text-neutral-100'
                }`}
                style={
                  value > 0
                    ? { backgroundColor: `rgba(198, 249, 78, ${0.1 + 0.45 * (value / maxCell)})` }
                    : undefined
                }
              >
                {value > 0 ? value : ''}
              </span>
            ))}
          </Fragment>
        ))}
      </div>

      <p className="mt-3 flex items-start gap-1.5 border-t border-white/[0.06] pt-2.5 text-[10px] leading-snug text-neutral-500">
        <Info size={11} className="mt-0.5 shrink-0 text-amber-300" />
        {message}
      </p>
    </Card>
  );
}
