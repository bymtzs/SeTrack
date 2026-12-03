import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Dumbbell,
  Flame,
  Minus,
  Pencil,
  Play,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '../lib/store';
import type { Session } from '../lib/types';
import {
  bestSet,
  exercisePlannedTop,
  exerciseVolume,
  normalizeName,
  previousSessionForWorkout,
  sessionDuration,
  sessionReps,
  sessionSets,
  sessionVolume,
  setPlannedReps,
  setPlannedRepsMax,
  setPlannedWeight,
  setWasAdjusted,
} from '../lib/stats';
import {
  formatDate,
  formatDuration,
  formatInt,
  formatPercent,
  formatReps,
  formatRestTime,
  formatStopwatch,
  formatTime,
  formatWeight,
} from '../lib/utils';
import {
  BackLink,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  NumberStepper,
  useToast,
} from '../components/ui';

export default function HistoryDetail() {
  const { id } = useParams<{ id: string }>();
  const { sessions, workouts, active, startSession, deleteSession, updateSession } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [draft, setDraft] = useState<Session | null>(null);

  useEffect(() => {
    setDraft(null);
  }, [id]);

  const storedSession = sessions.find((s) => s.id === id) ?? null;
  const session = draft ?? storedSession;
  const editing = draft !== null;
  const previous = useMemo(
    () => (session ? previousSessionForWorkout(sessions, session.workoutId, session) : null),
    [session, sessions],
  );

  if (!session) {
    return (
      <div className="animate-fade-up space-y-4">
        <BackLink to="/historico">Histórico</BackLink>
        <EmptyState
          icon={<Dumbbell size={26} />}
          title="Sessão não encontrada"
          description="Ela pode ter sido excluída do histórico."
          action={
            <Link to="/historico">
              <Button>Ver histórico</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const workout = workouts.find((w) => w.id === session.workoutId) ?? null;
  const duration = sessionDuration(session);
  const volume = sessionVolume(session);
  const prevVolume = previous ? sessionVolume(previous) : null;
  const volumeDelta = prevVolume !== null && prevVolume > 0 ? volume - prevVolume : null;

  const repeat = () => {
    if (!workout) {
      toast.show('A divisão original foi excluída. Recrie-a em Meus treinos.', 'error');
      return;
    }
    if (active) {
      setReplaceOpen(true);
      return;
    }
    startSession(workout);
    navigate('/treino');
  };

  return (
    <div className="animate-fade-up space-y-4">
      <BackLink to="/historico">Histórico</BackLink>

      <Card className="relative overflow-hidden p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-neutral-500">
              {formatDate(session.startedAt)} · {formatTime(session.startedAt)}
            </p>
            <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em] text-white sm:text-[26px]">
              {session.workoutName}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Badge color="#c6f94e">
                <Check size={10} /> Concluído
              </Badge>
              {session.exercises
                .map((ex) => ex.muscleGroup)
                .filter((group, index, arr) => group && arr.indexOf(group) === index)
                .slice(0, 4)
                .map((group) => (
                  <Badge key={group}>{group}</Badge>
                ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {editing ? (
              <>
                <Button
                  size="sm"
                  onClick={() => {
                    if (!draft) return;
                    void updateSession(draft).then(() => {
                      setDraft(null);
                      toast.show('Sessão atualizada');
                    });
                  }}
                >
                  <Check size={13} strokeWidth={3} /> Salvar
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setDraft(null)}>
                  <X size={13} /> Cancelar
                </Button>
              </>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setDraft({
                      ...session,
                      exercises: session.exercises.map((exercise) => ({
                        ...exercise,
                        sets: exercise.sets.map((set) => ({ ...set })),
                        warmups: (exercise.warmups ?? []).map((warmup) => ({ ...warmup })),
                      })),
                    })
                  }
                >
                  <Pencil size={13} /> Editar
                </Button>
                <Button size="sm" onClick={repeat}>
                  <Play size={13} fill="currentColor" /> Repetir
                </Button>
                <button
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                  aria-label="Excluir sessão"
                  className="grid h-9 w-9 place-items-center rounded-lg border border-red-500/25 bg-red-500/10 text-red-300 transition-colors hover:bg-red-500/20 hover:text-red-200"
                >
                  <Trash2 size={14} />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <MetricBox label="Duração" value={formatStopwatch(duration)} />
          <MetricBox label="Séries" value={String(sessionSets(session))} />
          <MetricBox label="Repetições" value={formatInt(sessionReps(session))} />
          <MetricBox
            label="Volume"
            value={`${formatInt(volume)} kg`}
            delta={volumeDelta}
          />
        </div>

        {editing ? (
          <p className="mt-3 rounded-xl border border-lime/20 bg-lime/[0.06] px-3 py-2 text-[11px] leading-relaxed text-lime">
            Editando carga e repetições das séries concluídas. Nada é apagado; ao salvar, as estatísticas e os
            recordes passam a usar os valores corrigidos.
          </p>
        ) : null}

        {session.note ? (
          <p className="mt-3 rounded-xl border border-white/[0.06] bg-ink-900/60 px-3 py-2.5 text-[12px] leading-relaxed text-neutral-300">
            {session.note}
          </p>
        ) : null}
      </Card>

      {previous ? (
        <Link
          to={`/historico/${previous.id}`}
          className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-ink-900/50 px-4 py-2.5 text-[12px] text-neutral-400 transition-colors hover:border-white/[0.12] hover:text-white"
        >
          <span>
            Comparando com a sessão anterior: {formatDate(previous.startedAt)} ·{' '}
            {formatInt(sessionVolume(previous))} kg
          </span>
          <ArrowRight size={14} />
        </Link>
      ) : null}

      <section className="space-y-2.5">
        <h2 className="px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
          Exercícios registrados
        </h2>
        {session.exercises.map((exercise, index) => {
          const current = bestSet(exercise.sets);
          const previousExercise = previous?.exercises.find(
            (ex) => normalizeName(ex.name) === normalizeName(exercise.name),
          );
          const previousBest = previousExercise ? bestSet(previousExercise.sets) : null;
          const weightDelta = previousBest && current.weight > 0 ? current.weight - previousBest.weight : null;
          const repsDelta = previousBest && current.reps > 0 ? current.reps - previousBest.reps : null;
          const targetRange = Array.from(
            new Set(
              exercise.sets
                .filter((s) => s.plannedRepsMax && s.plannedRepsMax > s.plannedReps)
                .map((s) => formatReps(s.plannedReps, s.plannedRepsMax)),
            ),
          ).join('/');

          return (
            <Card key={exercise.id} className="overflow-hidden">
              <div className="flex items-start gap-3 border-b border-white/[0.06] p-3.5">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md bg-white/[0.05] text-[10px] font-bold tabular-nums text-neutral-400">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="break-words text-[14px] font-semibold leading-snug text-white">
                    {exercise.name}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    {exercise.muscleGroup || 'Sem grupo'} · {exercise.sets.filter((s) => s.done).length}/
                    {exercise.sets.length} séries · {formatInt(exerciseVolume(exercise))} kg
                    {targetRange ? ` · alvo ${targetRange} reps` : ''}
                    {exercisePlannedTop(exercise) > 0
                      ? ` · planejado ${formatWeight(exercisePlannedTop(exercise))}`
                      : ''}
                  </p>
                </div>
                {weightDelta !== null ? (
                  <DeltaChip value={weightDelta} suffix="kg" />
                ) : null}
                {repsDelta !== null && weightDelta === 0 ? (
                  <DeltaChip value={repsDelta} suffix="rep" />
                ) : null}
              </div>

              {exercise.warmups && exercise.warmups.length > 0 ? (
                <div className="border-b border-white/[0.06] bg-amber-400/[0.03] px-3 py-2">
                  <div className="flex items-center justify-between px-1 pb-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/12 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-amber-300">
                      <Flame size={10} /> Séries de reconhecimento
                    </span>
                    <span className="text-[9px] text-neutral-500">aquecimento · não conta no volume</span>
                  </div>
                  <div className="space-y-0.5">
                    {exercise.warmups.map((warmup, warmupIndex) => (
                      <div
                        key={warmup.id}
                        className={`flex items-center justify-between gap-2 rounded-lg px-1 py-1 text-[11px] tabular-nums ${
                          warmup.done ? 'text-neutral-300' : 'text-neutral-500 opacity-70'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          {warmup.done ? <Check size={10} className="text-amber-300" /> : <Minus size={10} />}
                          {warmupIndex + 1}. {formatPercent(warmup.percent)} de{' '}
                          {warmup.basis === '1rm' ? '1RM' : 'Carga de trabalho'}
                        </span>
                        <span>
                          {formatWeight(warmup.weight)} × {warmup.reps}
                        </span>
                        <span className="text-neutral-500">{formatRestTime(warmup.restSec)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="p-3">
                <div
                  className={`grid gap-1 px-1 pb-1.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-neutral-600 ${
                    editing ? 'grid-cols-[28px_1fr_1fr]' : 'grid-cols-[36px_1fr_1fr_1fr]'
                  }`}
                >
                  <span>Série</span>
                  <span className="text-center">Carga</span>
                  <span className="text-center">Reps</span>
                  {editing ? null : <span className="text-center">Volume</span>}
                </div>
                <div className="space-y-1">
                  {exercise.sets.map((set, setIndex) => {
                    const canEdit = editing && set.done;
                    const patchSet = (patch: { weight?: number; reps?: number }) =>
                      setDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              exercises: prev.exercises.map((item) =>
                                item.id === exercise.id
                                  ? {
                                      ...item,
                                      sets: item.sets.map((entry) =>
                                        entry.id === set.id ? { ...entry, ...patch } : entry,
                                      ),
                                    }
                                  : item,
                              ),
                            }
                          : prev,
                      );
                    return (
                    <div
                      key={set.id}
                      className={`grid items-center gap-1 rounded-lg px-1 py-1.5 text-[12px] ${
                        editing ? 'grid-cols-[28px_1fr_1fr]' : 'grid-cols-[36px_1fr_1fr_1fr]'
                      } ${set.done ? 'bg-white/[0.025]' : 'opacity-45'}`}
                    >
                      <span className={`flex items-center gap-1 font-semibold tabular-nums ${set.done ? 'text-lime' : 'text-neutral-500'}`}>
                        {set.done ? <Check size={11} strokeWidth={3} /> : <Minus size={11} />}
                        {setIndex + 1}
                      </span>
                      {canEdit ? (
                        <>
                          <NumberStepper
                            dense
                            value={set.weight}
                            onChange={(value) => patchSet({ weight: value })}
                            min={0}
                            max={1000}
                            step={2.5}
                            suffix="kg"
                            label={`carga da série ${setIndex + 1}`}
                          />
                          <NumberStepper
                            dense
                            value={set.reps}
                            onChange={(value) => patchSet({ reps: value })}
                            min={0}
                            max={500}
                            step={1}
                            suffix="rep"
                            label={`repetições da série ${setIndex + 1}`}
                          />
                        </>
                      ) : (
                        <>
                          <span className="text-center tabular-nums text-neutral-200">{formatWeight(set.weight)}</span>
                          <span className="text-center tabular-nums text-neutral-200">{set.reps}</span>
                          {editing ? null : (
                            <span className="text-center tabular-nums text-neutral-500">
                              {formatInt(set.weight * set.reps)} kg
                            </span>
                          )}
                        </>
                      )}
                      <span className="col-span-full px-0.5 text-[10px] leading-tight tabular-nums text-neutral-600">
                        {setWasAdjusted(set) ? 'Ajustada · ' : ''}planejado{' '}
                        {formatWeight(setPlannedWeight(set))} ×{' '}
                        {formatReps(setPlannedReps(set), setPlannedRepsMax(set))}
                        {typeof set.rir === 'number'
                          ? ` · RIR ${set.rir === 0 ? 'falha' : set.rir === 5 ? '5+' : set.rir}`
                          : ''}
                      </span>
                    </div>
                    );
                  })}
                </div>
                {previousBest ? (
                  <p className="mt-2 px-1 text-[10px] text-neutral-600">
                    Sessão anterior: melhor série {formatWeight(previousBest.weight)} × {previousBest.reps}
                  </p>
                ) : null}
              </div>
            </Card>
          );
        })}
      </section>

      <div className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-ink-900/50 px-4 py-3 text-[12px] text-neutral-400">
        <span>
          Total: {sessionSets(session)} séries · {formatInt(sessionReps(session))} repetições
        </span>
        <span>{formatDuration(duration)}</span>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Excluir sessão?"
        message="Este registro será removido do histórico e das estatísticas de evolução. Esta ação não pode ser desfeita."
        confirmLabel="Excluir"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          setDeleteOpen(false);
          void deleteSession(session.id);
          toast.show('Sessão excluída');
          navigate('/historico');
        }}
      />

      <ConfirmDialog
        open={replaceOpen}
        title="Substituir treino em andamento?"
        message={
          <>
            Você tem <strong>{active?.workoutName}</strong> em andamento. Iniciar esta divisão descarta o progresso
            atual.
          </>
        }
        confirmLabel="Descartar e iniciar"
        onCancel={() => setReplaceOpen(false)}
        onConfirm={() => {
          setReplaceOpen(false);
          if (workout) {
            startSession(workout);
            navigate('/treino');
          }
        }}
      />
    </div>
  );
}

function MetricBox({ label, value, delta }: { label: string; value: string; delta?: number | null }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-ink-900/60 px-3 py-2.5">
      <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500">{label}</p>
      <div className="mt-0.5 flex items-baseline gap-1.5">
        <p className="text-[15px] font-semibold tabular-nums text-white">{value}</p>
        {delta !== null && delta !== undefined && Math.abs(delta) >= 1 ? <DeltaChip value={delta} suffix="kg" small /> : null}
      </div>
    </div>
  );
}

function DeltaChip({ value, suffix, small = false }: { value: number; suffix: string; small?: boolean }) {
  const positive = value > 0;
  const neutral = Math.round(value * 10) === 0;
  const Icon = positive ? TrendingUp : TrendingDown;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold tabular-nums ${
        small ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-1 text-[10px]'
      } ${
        neutral
          ? 'bg-white/[0.06] text-neutral-400'
          : positive
            ? 'bg-lime/12 text-lime'
            : 'bg-orange-500/12 text-orange-300'
      }`}
    >
      <Icon size={small ? 9 : 11} />
      {positive ? '+' : ''}
      {Math.round(value * 10) / 10} {suffix}
    </span>
  );
}
