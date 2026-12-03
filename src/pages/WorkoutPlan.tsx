import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Dumbbell, Flame, Pencil, Play, Timer, Trash2 } from 'lucide-react';
import { useApp } from '../lib/store';
import {
  accentColor,
  formatInt,
  formatPercent,
  formatReps,
  formatRestTime,
  formatWeight,
  maxSetWeight,
  warmupLoad,
} from '../lib/utils';
import { WARMUP_EXPLANATION } from '../lib/warmup';
import { BackLink, Button, Card, ConfirmDialog, EmptyState, useToast } from '../components/ui';

/** Somente leitura: mostra o planejamento do treino sem permitir edição. */
export default function WorkoutPlan() {
  const { id } = useParams<{ id: string }>();
  const { workouts, active, startSession, deleteWorkout } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const workout = workouts.find((w) => w.id === id) ?? null;

  if (!workout) {
    return (
      <div className="animate-fade-up space-y-4">
        <BackLink to="/treinos">Meus treinos</BackLink>
        <EmptyState
          icon={<Dumbbell size={26} />}
          title="Treino não encontrado"
          description="Ele pode ter sido excluído. Volte para a lista de treinos."
          action={
            <Link to="/treinos">
              <Button>Ver meus treinos</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const color = accentColor(workout.accent);
  const totalSets = workout.exercises.reduce((acc, exercise) => acc + exercise.sets.length, 0);
  const totalWarmups = workout.exercises.reduce(
    (acc, exercise) => acc + (exercise.warmups?.length ?? 0),
    0,
  );

  const begin = () => {
    if (workout.exercises.length === 0) return;
    if (active) {
      setReplaceOpen(true);
      return;
    }
    startSession(workout);
    navigate('/treino');
  };

  return (
    <div className="animate-fade-up space-y-4 pb-4">
      <div className="flex items-center justify-between gap-3">
        <BackLink to="/treinos">Meus treinos</BackLink>
        <span className="text-[11px] font-medium text-neutral-500">Somente leitura</span>
      </div>

      <Card className="relative overflow-hidden p-5">
        <span className="absolute inset-x-0 top-0 h-[3px]" style={{ backgroundColor: color }} />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-white sm:text-[26px]">
              {workout.name}
            </h1>
            <p className="mt-1 text-[12px] text-neutral-400">{workout.description || 'Sem descrição'}</p>
            <p className="mt-2 text-[11px] tabular-nums text-neutral-500">
              {workout.exercises.length} {workout.exercises.length === 1 ? 'exercício' : 'exercícios'} ·{' '}
              {totalSets} {totalSets === 1 ? 'série efetiva' : 'séries efetivas'}
              {totalWarmups > 0
                ? ` · ${totalWarmups} ${
                    totalWarmups === 1 ? 'série' : 'séries'
                  } de reconhecimento`
                : ''}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Link to={`/treinos/${workout.id}`}>
              <Button variant="secondary" size="sm">
                <Pencil size={13} /> Editar
              </Button>
            </Link>
            <Button size="sm" onClick={begin} disabled={workout.exercises.length === 0}>
              <Play size={13} fill="currentColor" /> Iniciar
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setDeleteOpen(true)}
              aria-label={`Excluir ${workout.name}`}
            >
              <Trash2 size={14} /> Excluir
            </Button>
          </div>
        </div>
      </Card>

      <section className="space-y-2.5">
        <h2 className="px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
          Planejamento
        </h2>
        <p className="px-1 text-[10px] leading-relaxed text-neutral-600">
          Cargas planejadas. O que for realizado no treino é registrado no histórico, separado do
          planejamento. {WARMUP_EXPLANATION}
        </p>

        {workout.exercises.length === 0 ? (
          <EmptyState
            icon={<Dumbbell size={26} />}
            title="Treino sem exercícios"
            description="Adicione exercícios, séries e cargas para montar o planejamento deste treino."
            action={
              <Link to={`/treinos/${workout.id}`}>
                <Button>
                  <Pencil size={15} /> Editar treino
                </Button>
              </Link>
            }
          />
        ) : (
          workout.exercises.map((exercise, index) => {
            const warmups = exercise.warmups ?? [];
            const basis = exercise.warmupRef ?? 'work';
            const reference = basis === '1rm' ? exercise.oneRepMax ?? 0 : maxSetWeight(exercise.sets);
            const plannedVolume = exercise.sets.reduce((acc, set) => acc + set.weight * set.reps, 0);

            return (
              <Card key={exercise.id} className="overflow-hidden">
                <div className="flex items-start gap-3 border-b border-white/[0.06] p-3.5">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md bg-white/[0.05] text-[10px] font-bold tabular-nums text-neutral-400">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words text-[14px] font-semibold leading-snug text-white">
                      {exercise.name || 'Exercício sem nome'}
                    </h3>
                    <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                      {exercise.muscleGroup || 'Sem grupo'} · {exercise.sets.length}{' '}
                      {exercise.sets.length === 1 ? 'série' : 'séries'}
                      {warmups.length > 0
                        ? ` · ${warmups.length} ${
                            warmups.length === 1 ? 'série' : 'séries'
                          } de reconhecimento`
                        : ''}
                    </p>
                  </div>
                  <span className="shrink-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] px-2 py-1 text-[10px] font-medium text-neutral-400">
                      <Timer size={10} /> {formatRestTime(exercise.restSec)}
                    </span>
                  </span>
                </div>

                {warmups.length > 0 ? (
                  <div className="border-b border-white/[0.06] bg-amber-400/[0.03] px-3 py-2">
                    <div className="flex items-center justify-between px-1 pb-1">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/12 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-amber-300">
                        <Flame size={10} /> Séries de reconhecimento
                      </span>
                      <span className="text-[9px] text-neutral-500">
                        {basis === '1rm'
                          ? `% de 1RM (${formatWeight(reference)})`
                          : '% de Carga de trabalho'}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      {warmups.map((warmup, warmupIndex) => (
                        <div
                          key={warmup.id}
                          className="flex items-center justify-between gap-2 rounded-lg px-1 py-1 text-[11px] tabular-nums text-neutral-300"
                        >
                          <span className="flex items-center gap-1.5">
                            <span className="text-amber-300/80">{warmupIndex + 1}.</span>
                            {formatPercent(warmup.percent)}
                          </span>
                          <span>
                            {formatWeight(warmupLoad(reference, warmup.percent))} × {warmup.reps}
                          </span>
                          <span className="text-neutral-500">{formatRestTime(warmup.restSec)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="p-3">
                  <div className="grid grid-cols-[36px_1fr_1fr_1fr] gap-1 px-1 pb-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-neutral-600">
                    <span>Série</span>
                    <span className="text-center">Carga</span>
                    <span className="text-center">Reps</span>
                    <span className="text-center">Volume</span>
                  </div>
                  <div className="space-y-1">
                    {exercise.sets.map((set, setIndex) => (
                      <div
                        key={set.id}
                        className="grid grid-cols-[36px_1fr_1fr_1fr] items-center gap-1 rounded-lg bg-white/[0.025] px-1 py-1.5 text-[12px]"
                      >
                        <span className="text-center font-semibold tabular-nums text-neutral-400">
                          {setIndex + 1}
                        </span>
                        <span className="text-center tabular-nums text-neutral-200">
                          {formatWeight(set.weight)}
                        </span>
                        <span className="text-center tabular-nums text-neutral-200">
                          {formatReps(set.reps, set.repsMax)}
                        </span>
                        <span className="text-center tabular-nums text-neutral-500">
                          {formatInt(set.weight * set.reps)} kg
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center justify-between px-1 text-[10px] text-neutral-600">
                    <span>
                      Volume planejado: <span className="text-neutral-400">{formatInt(plannedVolume)} kg</span>
                    </span>
                    {warmups.length > 0 ? <span>Reconhecimento (aquecimento) fora do volume</span> : null}
                  </div>
                  {exercise.notes ? (
                    <p className="mt-2 rounded-lg bg-white/[0.03] px-2 py-1.5 text-[11px] leading-relaxed text-neutral-400">
                      {exercise.notes}
                    </p>
                  ) : null}
                </div>
              </Card>
            );
          })
        )}
      </section>

      {workout.exercises.length > 0 ? (
        <Link
          to={`/treinos/${workout.id}`}
          className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-ink-900/60 px-4 py-3 text-[13px] text-neutral-400 transition-colors hover:border-white/[0.12] hover:text-white"
        >
          <span>Editar exercícios, cargas e séries</span>
          <Pencil size={15} />
        </Link>
      ) : null}

      <ConfirmDialog
        open={deleteOpen}
        title="Excluir treino?"
        message={
          <>
            A divisão <strong>{workout.name}</strong> e suas configurações de exercícios serão removidas. As
            sessões já concluídas no histórico são mantidas.
          </>
        }
        confirmLabel="Excluir treino"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          setDeleteOpen(false);
          void deleteWorkout(workout.id);
          toast.show('Treino excluído');
          navigate('/treinos');
        }}
      />

      <ConfirmDialog
        open={replaceOpen}
        title="Substituir treino em andamento?"
        message={
          <>
            Você tem <strong>{active?.workoutName}</strong> em andamento. Iniciar este treino descarta o
            progresso atual.
          </>
        }
        confirmLabel="Descartar e iniciar"
        onCancel={() => setReplaceOpen(false)}
        onConfirm={() => {
          setReplaceOpen(false);
          startSession(workout);
          navigate('/treino');
        }}
      />
    </div>
  );
}
