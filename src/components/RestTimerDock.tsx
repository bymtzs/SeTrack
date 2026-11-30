import { Check, Pause, Play, Plus, RotateCcw, SkipForward, Timer, X } from 'lucide-react';
import { useRestTimer } from '../lib/timer';
import { formatClock, pct } from '../lib/utils';
import { Ring } from './ui';

export function RestTimerDock() {
  const { rest, remainingMs, totalMs, finished, pause, resume, reset, skip, addTime, dismiss } = useRestTimer();

  if (!rest) return null;

  const isPaused = rest.endsAt === null && !finished;
  const progress = totalMs > 0 ? remainingMs / totalMs : 0;

  return (
    <>
      {finished ? <RestFinishedOverlay label={rest.label} onDismiss={dismiss} /> : null}

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+68px)] z-50 flex justify-center px-3 lg:inset-x-auto lg:bottom-6 lg:right-6 lg:left-auto lg:justify-end lg:px-0">
        <div
          className={`pointer-events-auto w-full max-w-md animate-fade-up overflow-hidden rounded-2.5xl border bg-ink-850/95 shadow-[0_-8px_40px_-12px_rgba(0,0,0,0.9)] backdrop-blur-xl transition-colors lg:w-[380px] ${
            finished ? 'border-lime/40' : 'border-white/[0.09]'
          }`}
        >
          <div className="flex items-center gap-3.5 p-3.5">
            <Ring progress={progress} size={58} stroke={5} color={finished ? '#c6f94e' : '#c6f94e'}>
              <span className="text-[15px] font-bold tabular-nums text-white">
                {finished ? <Check size={20} className="text-lime" /> : formatClock(remainingMs)}
              </span>
            </Ring>

            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-lime/85">
                <Timer size={11} /> {finished ? 'Descanso concluído' : isPaused ? 'Pausado' : 'Descanso'}
              </p>
              <p className="mt-0.5 truncate text-[13px] font-medium text-white">{rest.label}</p>
              <p className="text-[11px] text-neutral-500">
                {formatClock(remainingMs)} de {Math.round(totalMs / 1000)}s
              </p>
            </div>

            <div className="flex items-center gap-1">
              {finished ? (
                <button
                  type="button"
                  onClick={skip}
                  aria-label="Fechar cronômetro"
                  className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.06] text-neutral-400 hover:text-white"
                >
                  <X size={16} />
                </button>
              ) : isPaused ? (
                <button
                  type="button"
                  onClick={resume}
                  aria-label="Continuar descanso"
                  className="grid h-10 w-10 place-items-center rounded-full bg-lime text-ink-950"
                >
                  <Play size={17} fill="currentColor" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={pause}
                  aria-label="Pausar descanso"
                  className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.08] text-white hover:bg-white/[0.14]"
                >
                  <Pause size={16} fill="currentColor" />
                </button>
              )}
              <button
                type="button"
                onClick={skip}
                aria-label="Pular descanso"
                className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.06] text-neutral-300 hover:bg-white/[0.12] hover:text-white"
              >
                <SkipForward size={16} />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-white/[0.06] px-3 py-2">
            <button
              type="button"
              onClick={() => addTime(15)}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-neutral-400 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              <Plus size={12} /> 15s
            </button>
            <button
              type="button"
              onClick={reset}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-neutral-400 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              <RotateCcw size={12} /> Reiniciar
            </button>
            <button
              type="button"
              onClick={skip}
              className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-lime transition-colors hover:bg-lime/10"
            >
              Pular descanso
            </button>
          </div>

          <div className="h-[2px] w-full bg-white/[0.06]">
            <div
              className="h-full bg-lime transition-[width] duration-200 ease-linear"
              style={{ width: `${pct(totalMs - remainingMs, totalMs)}%` }}
            />
          </div>
        </div>
      </div>
    </>
  );
}

function RestFinishedOverlay({ label, onDismiss }: { label: string; onDismiss: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink-950/80 p-5 backdrop-blur-md">
      <div className="w-full max-w-sm animate-fade-up text-center">
        <div className="mx-auto mb-6 grid h-40 w-40 place-items-center rounded-full border-2 border-lime/40 bg-lime/[0.08] shadow-[0_0_80px_-10px_rgba(198,249,78,0.55)]">
          <Check size={64} className="text-lime" strokeWidth={2.6} />
        </div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-lime">Descanso finalizado</p>
        <h2 className="mt-2 text-2xl font-bold tracking-[-0.02em] text-white">Hora da próxima série</h2>
        <p className="mt-1.5 text-sm text-neutral-400">{label}</p>
        <button
          type="button"
          onClick={onDismiss}
          className="mt-7 h-12 w-full rounded-2xl bg-lime text-[15px] font-semibold text-ink-950 transition-transform active:scale-[0.98]"
        >
          Voltar ao treino
        </button>
      </div>
    </div>
  );
}
