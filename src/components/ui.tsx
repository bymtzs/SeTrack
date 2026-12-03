import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Loader2, Minus, Plus, X } from 'lucide-react';
import { clamp, toNumber } from '../lib/utils';

/* --------------------------------- BackLink -------------------------------- */

/** Volta para a tela anterior em qualquer página: mesmo formato em todo o app. */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-[13px] font-semibold text-neutral-200 transition-colors hover:border-lime/40 hover:bg-lime/10 hover:text-lime"
    >
      <ArrowLeft size={16} /> {children}
    </Link>
  );
}

/* ---------------------------------- Button --------------------------------- */

/**
 * Padrões de ação do app:
 * - primary  → ações principais (criar, salvar, iniciar, confirmar)
 * - secondary → utilidades neutras (editar, duplicar, copiar)
 * - cancel   → cancelar / voltar / sair sem salvar
 * - danger   → destrutivas (excluir, descartar, remover)
 * - add      → adicionar item a uma lista (tracejado)
 * - ghost / outline → usos pontuais
 */
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger' | 'cancel' | 'add';
type ButtonSize = 'sm' | 'md' | 'lg';

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-lime text-ink-950 hover:bg-lime-soft active:bg-lime-deep shadow-[0_8px_30px_-12px_rgba(198,249,78,0.55)]',
  secondary: 'bg-ink-750 text-neutral-100 hover:bg-ink-700 border border-white/[0.06]',
  ghost: 'bg-transparent text-neutral-300 hover:bg-white/[0.06] hover:text-white',
  outline: 'bg-transparent text-neutral-200 border border-white/15 hover:bg-white/[0.05]',
  cancel:
    'bg-transparent text-neutral-300 border border-white/12 hover:bg-white/[0.05] hover:text-white',
  danger: 'bg-red-500/12 text-red-300 border border-red-500/30 hover:bg-red-500/20 hover:text-red-200',
  add: 'bg-transparent text-neutral-300 border border-dashed border-white/15 hover:border-lime/40 hover:text-lime',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-[13px] gap-1.5 rounded-xl',
  md: 'h-11 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-14 px-6 text-[15px] gap-2.5 rounded-2xl',
};

export function Button({
  variant = 'primary',
  size = 'md',
  block = false,
  loading = false,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold tracking-[-0.01em] transition-all duration-150 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45 ${buttonVariants[variant]} ${buttonSizes[size]} ${block ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : null}
      {children}
    </button>
  );
}

/* ----------------------------------- Card ---------------------------------- */

export function Card({
  children,
  className = '',
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article';
}) {
  return <Tag className={`card-surface ${className}`}>{children}</Tag>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 px-1">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">{children}</h2>
      {action}
    </div>
  );
}

/* ---------------------------------- Inputs --------------------------------- */

const fieldBase =
  'w-full rounded-xl border border-white/[0.08] bg-ink-900/80 px-3.5 text-[15px] text-white placeholder:text-neutral-600 transition-colors focus:border-lime/60 focus:outline-none focus:ring-2 focus:ring-lime/15';

export function Input({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${fieldBase} h-11 ${className}`} {...rest} />;
}

export function Textarea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${fieldBase} min-h-[84px] resize-y py-3 leading-relaxed ${className}`} {...rest} />;
}

export function Select({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        className={`${fieldBase} h-11 appearance-none pr-10 ${className}`}
        {...rest}
      >
        {children}
      </select>
      <svg
        className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <path d="M5 7.5 10 12.5 15 7.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  className = '',
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[12px] font-medium text-neutral-400">{label}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-[11px] text-neutral-500">{hint}</span> : null}
    </label>
  );
}

/* ------------------------------ Number stepper ----------------------------- */

/** Mostra o valor com vírgula decimal, como o resto do app (ex: 62,5%). */
function draftText(value: number): string {
  return String(value).replace('.', ',');
}

/**
 * Aceita vírgula ou ponto como separador decimal e descarta o resto.
 * O campo é `type="text"` de propósito: `type="number"` rejeita a vírgula
 * em vários navegadores, e no Brasil ela é o separador natural.
 */
function sanitizeDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.,]/g, '').replace(/\./g, ',');
  const [head, ...rest] = cleaned.split(',');
  return rest.length > 0 ? `${head},${rest.join('')}` : head;
}

export function NumberStepper({
  value,
  onChange,
  onCommit,
  onFocusValue,
  min = 0,
  max = 9999,
  step = 1,
  suffix,
  label,
  compact = false,
  dense = false,
}: {
  value: number;
  onChange: (value: number) => void;
  /** Chamado ao sair do campo, depois de aplicar o valor digitado. */
  onCommit?: (value: number) => void;
  /** Chamado ao focar o campo, com o valor atual (inclui ajustes de +/–). */
  onFocusValue?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  label?: string;
  compact?: boolean;
  dense?: boolean;
}) {
  const [draft, setDraft] = useState<string>(() => draftText(value));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setDraft(draftText(value));
  }, [value]);

  const commit = (raw: string) => {
    const parsed = clamp(toNumber(raw, min), min, max);
    onChange(parsed);
    setDraft(draftText(parsed));
    onCommit?.(parsed);
  };

  const bump = (delta: number) => {
    const next = clamp(Math.round((value + delta) * 100) / 100, min, max);
    onChange(next);
    setDraft(draftText(next));
  };

  const handleInput = (raw: string) => {
    const cleaned = sanitizeDecimalInput(raw);
    setDraft(cleaned);
    if (cleaned === '' || cleaned === ',') return;
    const parsed = Number(cleaned.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed >= min && parsed <= max) onChange(parsed);
  };

  const tight = compact || dense;
  const numberInputClass =
    'w-full min-w-0 text-center font-semibold tabular-nums text-white [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';
  const buttonClass = `grid shrink-0 place-items-center rounded-xl border border-white/[0.07] bg-ink-800 text-neutral-300 transition-colors active:bg-ink-700 disabled:opacity-40 ${tight ? 'h-10 w-8' : 'h-10 w-10 sm:h-11 sm:w-11'}`;

  return (
    <div className={`flex min-w-0 items-center ${tight ? 'gap-1' : 'gap-1.5'}`}>
      <button
        type="button"
        aria-label={label ? `Diminuir ${label}` : 'Diminuir'}
        onClick={() => bump(-step)}
        className={buttonClass}
      >
        <Minus size={15} strokeWidth={2.4} />
      </button>
      {tight ? (
        <label className="flex h-10 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl border border-white/[0.08] bg-ink-900/80 px-1 transition-colors focus-within:border-lime/60 focus-within:ring-2 focus-within:ring-lime/15">
          {suffix ? (
            <span className="text-[8px] font-semibold uppercase leading-none tracking-[0.1em] text-neutral-500">
              {suffix}
            </span>
          ) : null}
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            aria-label={label}
            value={draft}
            onFocus={() => {
              focused.current = true;
              onFocusValue?.(value);
            }}
            onBlur={() => {
              focused.current = false;
              commit(draft);
            }}
            onChange={(event) => handleInput(event.target.value)}
            className={`${numberInputClass} h-[15px] bg-transparent text-[13px] leading-none outline-none`}
          />
        </label>
      ) : (
        <div className="relative min-w-0 flex-1">
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            aria-label={label}
            value={draft}
            onFocus={() => {
              focused.current = true;
              onFocusValue?.(value);
            }}
            onBlur={() => {
              focused.current = false;
              commit(draft);
            }}
            onChange={(event) => handleInput(event.target.value)}
            className={`${numberInputClass} h-11 rounded-xl border border-white/[0.08] bg-ink-900/80 px-3 text-[15px] focus:border-lime/60 focus:outline-none focus:ring-2 focus:ring-lime/15 ${suffix ? 'pr-9' : ''}`}
          />
          {suffix ? (
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-neutral-500">
              {suffix}
            </span>
          ) : null}
        </div>
      )}
      <button
        type="button"
        aria-label={label ? `Aumentar ${label}` : 'Aumentar'}
        onClick={() => bump(step)}
        className={buttonClass}
      >
        <Plus size={15} strokeWidth={2.4} />
      </button>
    </div>
  );
}

/* ---------------------------------- Modal ---------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  dismissable = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  dismissable?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dismissable) onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, dismissable]);

  if (!open) return null;

  const width = size === 'sm' ? 'max-w-sm' : size === 'lg' ? 'max-w-2xl' : 'max-w-md';

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Fechar"
        onClick={() => dismissable && onClose()}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-[fade-up_0.2s_ease-out]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative w-full ${width} animate-fade-up rounded-t-3xl border border-white/10 bg-ink-850 shadow-2xl sm:rounded-3xl`}
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-5">
          <div>
            <h3 className="text-lg font-semibold tracking-[-0.01em] text-white">{title}</h3>
            {description ? <p className="mt-1 text-[13px] leading-relaxed text-neutral-400">{description}</p> : null}
          </div>
          {dismissable ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[0.06] text-neutral-400 transition-colors hover:text-white"
            >
              <X size={17} />
            </button>
          ) : null}
        </div>
        {children ? <div className="max-h-[65vh] overflow-y-auto px-5 py-4">{children}</div> : null}
        {footer ? <div className="safe-bottom border-t border-white/[0.06] px-5 py-4">{footer}</div> : <div className="pb-5" />}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <div className="flex gap-2">
          <Button variant="cancel" block onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} block onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="flex gap-3">
        <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full ${danger ? 'bg-red-500/12 text-red-300' : 'bg-lime/12 text-lime'}`}>
          <AlertTriangle size={18} />
        </span>
        <div className="text-sm leading-relaxed text-neutral-300">{message}</div>
      </div>
    </Modal>
  );
}

/* ---------------------------------- Switch --------------------------------- */

export function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-white">{label}</p>
        {description ? <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">{description}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-lime' : 'bg-ink-600'}`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-ink-950 transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`}
        />
      </button>
    </div>
  );
}

/* ---------------------------------- Toasts --------------------------------- */

type ToastKind = 'success' | 'error' | 'info';
type ToastItem = { id: number; message: string; kind: ToastKind };
type ToastApi = { show: (message: string, kind?: ToastKind) => void };

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const show = useCallback((message: string, kind: ToastKind = 'success') => {
    counter.current += 1;
    const id = counter.current;
    setItems((prev) => [...prev.slice(-2), { id, message, kind }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+150px)] z-[95] flex flex-col items-center gap-2 px-4 lg:bottom-8">
        {items.map((item) => (
          <div
            key={item.id}
            role="status"
            className={`animate-fade-up rounded-2xl border px-4 py-2.5 text-[13px] font-medium shadow-xl backdrop-blur-md ${
              item.kind === 'error'
                ? 'border-red-500/30 bg-red-950/85 text-red-200'
                : item.kind === 'info'
                  ? 'border-white/10 bg-ink-800/95 text-neutral-200'
                  : 'border-lime/25 bg-ink-800/95 text-lime'
            }`}
          >
            {item.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast deve ser usado dentro de ToastProvider');
  return ctx;
}

/* -------------------------------- Empty state ------------------------------ */

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={`flex flex-col items-center px-6 py-12 text-center ${className}`}>
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.04] text-lime">{icon}</div>
      <h3 className="text-[17px] font-semibold text-white">{title}</h3>
      {description ? <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-neutral-400">{description}</p> : null}
      {action ? <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{action}</div> : null}
    </Card>
  );
}

/* ----------------------------------- Ring ---------------------------------- */

export function Ring({
  progress,
  size = 64,
  stroke = 5,
  color = '#c6f94e',
  children,
  trackColor = 'rgba(255,255,255,0.09)',
}: {
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  children?: ReactNode;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamp(progress, 0, 1));
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={trackColor} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.25s linear' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function Badge({
  children,
  color,
  className = '',
}: {
  children: ReactNode;
  color?: string;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${className}`}
      style={
        color
          ? { backgroundColor: `${color}1f`, color, border: `1px solid ${color}33` }
          : { backgroundColor: 'rgba(255,255,255,0.05)', color: '#a3a3a3', border: '1px solid rgba(255,255,255,0.07)' }
      }
    >
      {children}
    </span>
  );
}
