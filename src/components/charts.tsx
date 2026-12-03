import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatShortDate } from '../lib/utils';

type TooltipEntry = {
  value?: number | string;
  name?: string;
  color?: string;
  dataKey?: string | number;
  payload?: Record<string, unknown>;
};

function ChartTooltip({
  active,
  payload,
  label,
  unit,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  unit?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload as { fullDate?: number; labelFull?: string } | undefined;
  const nonZero = payload.filter((entry) => Number(entry.value) !== 0);
  const entries = nonZero.length > 0 ? nonZero : payload;
  return (
    <div className="rounded-xl border border-white/10 bg-ink-800/95 px-3 py-2 shadow-xl backdrop-blur">
      <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500">
        {point?.labelFull ?? (point?.fullDate ? formatShortDate(point.fullDate) : label)}
      </p>
      {entries.map((entry) => (
        <p key={String(entry.dataKey)} className="mt-0.5 text-[12px] font-semibold text-white">
          <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ backgroundColor: entry.color }} />
          {entry.name}: {typeof entry.value === 'number' ? Math.round(entry.value * 100) / 100 : entry.value}
          {unit ?? ''}
        </p>
      ))}
    </div>
  );
}

const axisProps = {
  stroke: '#4b5563',
  tick: { fill: '#6b7280', fontSize: 10 },
  axisLine: false,
  tickLine: false,
};

export function LoadChart({
  data,
  height = 210,
}: {
  data: { label: string; maxWeight: number; fullDate: number; labelFull?: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey="label" {...axisProps} minTickGap={18} />
        <YAxis {...axisProps} width={46} tickFormatter={(value) => `${value}`} />
        <Tooltip content={<ChartTooltip unit=" kg" />} cursor={{ stroke: 'rgba(198,249,78,0.3)' }} />
        <Line
          type="monotone"
          dataKey="maxWeight"
          name="Carga máx."
          stroke="#c6f94e"
          strokeWidth={2.4}
          dot={{ r: 3, fill: '#0d0f10', stroke: '#c6f94e', strokeWidth: 2 }}
          activeDot={{ r: 5, fill: '#c6f94e', stroke: '#0d0f10', strokeWidth: 2 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function RepsChart({
  data,
  height = 190,
}: {
  data: { label: string; totalReps: number; fullDate: number; labelFull?: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey="label" {...axisProps} minTickGap={18} />
        <YAxis {...axisProps} width={46} />
        <Tooltip content={<ChartTooltip unit=" reps" />} cursor={{ stroke: 'rgba(255,255,255,0.2)' }} />
        <Line
          type="monotone"
          dataKey="totalReps"
          name="Repetições"
          stroke="#8ab4ff"
          strokeWidth={2.2}
          dot={{ r: 2.5, fill: '#0d0f10', stroke: '#8ab4ff', strokeWidth: 2 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function VolumeChart({
  data,
  height = 190,
}: {
  data: { label: string; volume: number; fullDate: number; labelFull?: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id="volumeFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c6f94e" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#c6f94e" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey="label" {...axisProps} minTickGap={18} />
        <YAxis {...axisProps} width={50} tickFormatter={(value: number) => (value >= 1000 ? `${Math.round(value / 1000)}k` : String(value))} />
        <Tooltip content={<ChartTooltip unit=" kg" />} cursor={{ stroke: 'rgba(198,249,78,0.3)' }} />
        <Area
          type="monotone"
          dataKey="volume"
          name="Volume"
          stroke="#c6f94e"
          strokeWidth={2}
          fill="url(#volumeFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function GroupSetsChart({
  data,
  groups,
}: {
  data: Record<string, string | number>[];
  groups: { name: string; color: string }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey="label" {...axisProps} minTickGap={14} />
        <YAxis {...axisProps} width={40} allowDecimals={false} />
        <Tooltip content={<ChartTooltip unit=" séries" />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
        {groups.map((group, index) => (
          <Bar
            key={group.name}
            dataKey={group.name}
            stackId="sets"
            name={group.name}
            fill={group.color}
            maxBarSize={30}
            radius={index === groups.length - 1 ? [5, 5, 0, 0] : 0}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MonthlyChart({ data }: { data: { label: string; count: number; fullDate: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey="label" {...axisProps} />
        <YAxis {...axisProps} width={40} allowDecimals={false} />
        <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
        <Bar dataKey="count" name="Treinos" fill="#c6f94e" radius={[5, 5, 0, 0]} maxBarSize={26} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function progressPoint(date: number, maxWeight: number, extra: Record<string, number> = {}) {
  return {
    label: formatShortDate(date),
    fullDate: date,
    maxWeight,
    ...extra,
  };
}

export type { TooltipEntry };
export { ChartTooltip };
