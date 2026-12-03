import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Play, Plus, Timer } from 'lucide-react';
import { useApp } from '../lib/store';
import type { Workout } from '../lib/types';
import { accentColor, formatStopwatch } from '../lib/utils';
import { useNow } from '../lib/useNow';
import { Button, ConfirmDialog, Modal, useToast } from './ui';

export function StartWorkoutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { workouts, active, startSession } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow(1000, open);
  const [pendingReplace, setPendingReplace] = useState<Workout | null>(null);

  const begin = (workout: Workout) => {
    startSession(workout);
    toast.show(`Treino iniciado: ${workout.name}`);
    onClose();
    navigate('/treino');
  };

  const handlePick = (workout: Workout) => {
    if (workout.exercises.length === 0) {
      toast.show('Adicione exercícios a este treino antes de iniciar.', 'error');
      return;
    }
    if (active) {
      setPendingReplace(workout);
      return;
    }
    begin(workout);
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Iniciar treino"
        description={workouts.length > 0 ? 'Escolha a divisão que vai treinar agora.' : undefined}
        footer={
          <div className="flex gap-2">
            <Button variant="cancel" block onClick={onClose}>
              Fechar
            </Button>
            <Button block onClick={() => { onClose(); navigate('/treinos'); }}>
              <Plus size={16} /> Gerenciar treinos
            </Button>
          </div>
        }
      >
        {active ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/treino');
            }}
            className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-lime/30 bg-lime/[0.07] p-3.5 text-left transition-colors hover:bg-lime/[0.12]"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-lime/15 text-lime">
              <Timer size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-lime/80">
                Treino em andamento
              </span>
              <span className="block truncate text-sm font-semibold text-white">{active.workoutName}</span>
              <span className="block text-[11px] text-neutral-400 tabular-nums">
                {formatStopwatch(now - active.startedAt)} decorridos
              </span>
            </span>
            <ArrowRight size={17} className="text-lime" />
          </button>
        ) : null}

        {workouts.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-400">
            Você ainda não criou nenhum treino. Crie sua primeira divisão para começar.
          </p>
        ) : (
          <div className="space-y-2">
            {workouts.map((workout) => {
              const totalSets = workout.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
              const empty = workout.exercises.length === 0;
              return (
                <button
                  key={workout.id}
                  type="button"
                  onClick={() => handlePick(workout)}
                  aria-disabled={empty}
                  className={`group flex w-full items-center gap-3 rounded-2xl border border-white/[0.06] bg-ink-800/70 p-3 text-left transition-colors hover:border-white/15 hover:bg-ink-800 ${
                    empty ? 'opacity-55' : ''
                  }`}
                >
                  <span
                    className="h-10 w-1 shrink-0 rounded-full"
                    style={{ backgroundColor: accentColor(workout.accent) }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-white">{workout.name}</span>
                    <span className="block text-[11px] text-neutral-500">
                      {empty
                        ? 'Sem exercícios — edite antes de iniciar'
                        : `${workout.exercises.length} exercícios · ${totalSets} séries`}
                    </span>
                  </span>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[0.06] text-neutral-300 transition-colors group-hover:bg-lime group-hover:text-ink-950">
                    <Play size={14} fill="currentColor" />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={pendingReplace !== null}
        title="Substituir treino em andamento?"
        message={
          <>
            Existe um treino em andamento (<strong>{active?.workoutName}</strong>). Iniciar{' '}
            <strong>{pendingReplace?.name}</strong> agora descarta o treino atual, incluindo as séries já
            registradas e não finalizadas.
          </>
        }
        confirmLabel="Descartar e iniciar"
        onCancel={() => setPendingReplace(null)}
        onConfirm={() => {
          const workout = pendingReplace;
          setPendingReplace(null);
          if (workout) begin(workout);
        }}
      />
    </>
  );
}
