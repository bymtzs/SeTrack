import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { ChevronDown } from 'lucide-react';
import { clamp, formatRestTime } from '../lib/utils';
import { Button, Modal } from './ui';

const ITEM_HEIGHT = 44;
const HEIGHT = 220;

/** Rest options: desativado, then 5s … 5min in 5-second steps. */
export const REST_OPTIONS = Array.from({ length: 61 }, (_, index) => index * 5);

function nearestIndex(values: number[], value: number): number {
  let best = 0;
  let bestDelta = Number.POSITIVE_INFINITY;
  values.forEach((item, index) => {
    const delta = Math.abs(item - value);
    if (delta < bestDelta) {
      best = index;
      bestDelta = delta;
    }
  });
  return best;
}

/**
 * iOS-style wheel picker.
 * The list is scrolled natively (so touch scrolling keeps the platform's inertia),
 * each row snaps to the center band, and rows fade / shrink with distance.
 */
export function WheelPicker({
  values,
  value,
  onChange,
  format = String,
  ariaLabel = 'Seletor',
}: {
  values: number[];
  value: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  ariaLabel?: string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<number | null>(null);
  const [position, setPosition] = useState(() => nearestIndex(values, value));
  const valuesRef = useRef(values);
  const valueRef = useRef(value);

  useEffect(() => {
    valuesRef.current = values;
    valueRef.current = value;
  }, [values, value]);

  const scrollToIndex = useCallback((index: number, behavior: ScrollBehavior = 'auto') => {
    const node = scrollerRef.current;
    if (!node) return;
    node.scrollTo({ top: index * ITEM_HEIGHT, behavior });
  }, []);

  useLayoutEffect(() => {
    scrollToIndex(nearestIndex(values, value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the wheel in sync when the value changes from outside.
  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;
    const index = nearestIndex(values, value);
    if (Math.abs(node.scrollTop - index * ITEM_HEIGHT) > 2) {
      scrollToIndex(index);
      setPosition(index);
    }
  }, [value, values, scrollToIndex]);

  const settle = useCallback(() => {
    const node = scrollerRef.current;
    if (!node) return;
    const raw = node.scrollTop / ITEM_HEIGHT;
    const index = clamp(Math.round(raw), 0, values.length - 1);
    if (Math.abs(node.scrollTop - index * ITEM_HEIGHT) > 0.5) {
      scrollToIndex(index, 'smooth');
    }
    setPosition(index);
    const next = values[index];
    if (next !== undefined && next !== value) onChange(next);
  }, [values, value, onChange, scrollToIndex]);

  const handleScroll = () => {
    const node = scrollerRef.current;
    if (!node) return;
    setPosition(node.scrollTop / ITEM_HEIGHT);
    if (settleTimer.current) window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(settle, 130);
  };

  useEffect(() => () => {
    if (settleTimer.current) window.clearTimeout(settleTimer.current);
  }, []);

  const pick = (index: number) => {
    scrollToIndex(index, 'smooth');
    setPosition(index);
    onChange(values[index]);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const current = nearestIndex(valuesRef.current, valueRef.current);
    const next = clamp(current + (event.key === 'ArrowDown' ? 1 : -1), 0, values.length - 1);
    pick(next);
  };

  const padding = (HEIGHT - ITEM_HEIGHT) / 2;

  return (
    <div className="relative w-full select-none" style={{ height: HEIGHT }}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1 top-1/2 z-10 -translate-y-1/2 rounded-2xl border border-white/[0.1] bg-white/[0.055] shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]"
        style={{ height: ITEM_HEIGHT }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[70px] bg-gradient-to-b from-ink-850 via-ink-850/80 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[70px] bg-gradient-to-t from-ink-850 via-ink-850/80 to-transparent"
      />

      <div
        ref={scrollerRef}
        role="listbox"
        aria-label={ariaLabel}
        tabIndex={0}
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
        className="hide-scrollbar relative z-0 h-full w-full snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-xl focus-visible:outline-none"
        style={{ paddingTop: padding, paddingBottom: padding }}
      >
        {values.map((item, index) => {
          const distance = Math.abs(index - position);
          const selected = Math.round(position) === index;
          return (
            <button
              key={item}
              type="button"
              role="option"
              aria-selected={selected}
              onClick={() => pick(index)}
              className={`flex w-full snap-center items-center justify-center tabular-nums transition-[color] duration-150 ${
                selected ? 'font-semibold text-white' : 'font-medium text-neutral-300'
              }`}
              style={{
                height: ITEM_HEIGHT,
                scrollSnapAlign: 'center',
                opacity: Math.max(0.14, 1 - distance * 0.3),
                transform: `scale(${Math.max(0.7, 1 - distance * 0.075)})`,
              }}
            >
              {format(item)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Trigger + modal that lets the user pick a rest time with the wheel. */
export function RestTimeField({
  value,
  onChange,
  label = 'Tempo de descanso',
  compact = false,
  className = '',
}: {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const normalized = clamp(Math.round(value / 5) * 5, 0, 300);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setDraft(normalized);
          setOpen(true);
        }}
        aria-label={`${label}: ${formatRestTime(value)}. Toque para escolher`}
        aria-haspopup="dialog"
        className={`flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-ink-900/80 px-3 text-left transition-colors hover:border-white/[0.16] focus:border-lime/60 focus:outline-none focus:ring-2 focus:ring-lime/15 ${
          compact ? 'h-10' : 'h-11'
        } ${className}`}
      >
        <span
          className={`truncate font-semibold tabular-nums ${
            value > 0 ? 'text-white' : 'text-neutral-400'
          } ${compact ? 'text-[12px]' : 'text-[14px]'}`}
        >
          {formatRestTime(value)}
        </span>
        <ChevronDown size={15} className="shrink-0 text-neutral-500" />
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        description="De 5 em 5 segundos — de desativado até 5 minutos."
        size="sm"
        footer={
          <div className="flex gap-2">
            <Button variant="cancel" block onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              block
              onClick={() => {
                onChange(draft);
                setOpen(false);
              }}
            >
              Usar {formatRestTime(draft)}
            </Button>
          </div>
        }
      >
        <div className="pt-1">
          <WheelPicker
            values={REST_OPTIONS}
            value={draft}
            onChange={setDraft}
            format={formatRestTime}
            ariaLabel={label}
          />
          <p className="mt-1 text-center text-[11px] text-neutral-500">
            Deslize para cima ou para baixo. O valor central é o escolhido.
          </p>
        </div>
      </Modal>
    </>
  );
}
