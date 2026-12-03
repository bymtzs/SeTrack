export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    try {
      return crypto.randomUUID();
    } catch {
      /* fall through */
    }
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function toNumber(value: string, fallback = 0): number {
  const normalized = value.replace(',', '.').trim();
  if (normalized === '') return fallback;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function formatRestTime(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  if (safe === 0) return 'Desativado';
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  if (minutes === 0) return `${rest}s`;
  return `${minutes}min ${rest}s`;
}

export function formatReps(reps: number, repsMax?: number | null): string {
  if (repsMax && repsMax > reps) return `${reps}–${repsMax}`;
  return String(reps);
}

export function formatWeight(value: number): string {
  if (!Number.isFinite(value)) return '0 kg';
  const rounded = Math.round(value * 100) / 100;
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace('.', ',');
  return `${text} kg`;
}

/** Maior carga entre as séries informadas (referência padrão do reconhecimento). */
export function maxSetWeight(sets: { weight: number }[]): number {
  return sets.reduce((max, set) => (set.weight > max ? set.weight : max), 0);
}

/** Carga de uma série de reconhecimento, arredondada para o meio quilo mais próximo. */
export function warmupLoad(referenceWeight: number, percent: number): number {
  const raw = (Math.max(0, referenceWeight) * Math.max(0, percent)) / 100;
  return Math.round(raw * 2) / 2;
}

export function formatPercent(percent: number): string {
  const rounded = Math.round(percent * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',');
  return `${text}%`;
}

export function formatInt(value: number): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(value);
}

export function formatDuration(ms: number): string {
  const totalMs = Math.max(0, ms);
  const totalMinutes = Math.floor(totalMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}min`;
  if (totalMinutes > 0) return `${totalMinutes}min`;
  const seconds = Math.floor(totalMs / 1000);
  return `${seconds}s`;
}

export function formatLongDuration(ms: number): string {
  const totalMs = Math.max(0, ms);
  const totalMinutes = Math.floor(totalMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, '0')} min`;
  return `${minutes} min`;
}

export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatStopwatch(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
const shortDateFormatter = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
const timeFormatter = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const weekdayFormatter = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' });
const monthFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const shortMonthFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'short' });

export function formatDate(ts: number): string {
  return dateFormatter.format(new Date(ts));
}

export function formatShortDate(ts: number): string {
  return shortDateFormatter.format(new Date(ts));
}

export function formatTime(ts: number): string {
  return timeFormatter.format(new Date(ts));
}

export function formatWeekday(ts: number): string {
  return weekdayFormatter.format(new Date(ts));
}

export function formatMonth(ts: number): string {
  return monthFormatter.format(new Date(ts));
}

/** Mês abreviado com ano, ex.: "set/25". */
export function formatMonthShort(ts: number): string {
  const date = new Date(ts);
  return `${shortMonthFormatter.format(date).replace('.', '')}/${String(date.getFullYear()).slice(-2)}`;
}

export function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return 'Boa noite';
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function startOfDay(ts: number): number {
  const date = new Date(ts);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function sameDay(a: number, b: number): boolean {
  return startOfDay(a) === startOfDay(b);
}

export function daysAgoLabel(ts: number): string {
  const today = startOfDay(Date.now());
  const day = startOfDay(ts);
  const diff = Math.round((today - day) / 86400000);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  if (diff > 1 && diff < 7) return `${diff} dias atrás`;
  return formatShortDate(ts);
}

export const MUSCLE_GROUPS = [
  'Peito',
  'Costas',
  'Ombros',
  'Bíceps',
  'Tríceps',
  'Pernas',
  'Glúteos',
  'Panturrilha',
  'Abdômen',
  'Antebraço',
  'Cardio',
  'Corpo inteiro',
];

export const ACCENTS = [
  { name: 'Lima', value: '#c6f94e' },
  { name: 'Laranja', value: '#ff9d2f' },
  { name: 'Azul', value: '#5fb6ff' },
  { name: 'Rosa', value: '#ff6f91' },
  { name: 'Violeta', value: '#a78bfa' },
  { name: 'Vermelho', value: '#ff5a4e' },
];

export function accentColor(index: number): string {
  return ACCENTS[index % ACCENTS.length]?.value ?? ACCENTS[0].value;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const value = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function pct(value: number, total: number): number {
  if (total <= 0) return 0;
  return clamp(Math.round((value / total) * 100), 0, 100);
}
