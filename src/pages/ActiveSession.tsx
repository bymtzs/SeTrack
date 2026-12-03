import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronRight,
  CircleCheck,
  Dumbbell,
  Flag,
  Flame,
  Minus,
  Play,
  Plus,
  Timer,
  Trash2,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { useApp } from '../lib/store';
import { useRestTimer } from '../lib/timer';
import { useNow } from '../lib/useNow';
import type { LoggedSet, LoggedWarmup, Session, SessionExercise } from '../lib/types';
import {
  MUSCLE_GROUPS,
  accentColor,
  formatPercent,
  formatReps,
  formatRestTime,
  formatStopwatch,
  formatWeight,
  maxSetWeight,
  pct,
  uid,
} from '../lib/utils';
import { warmupCalculatedLoad } from '../lib/warmup';
import { checkRepsValue, checkWeightValue, exerciseWeightReference } from '../lib/insights';
import { loadAdviceFor, type LoadAdvice } from '../lib/progression';
import {
  bestSet,
  exerciseDoneSets,
  exercisePlannedTop,
  normalizeName,
  personalRecords,
  sessionVolume,
  finishedSessions,
  setPlannedReps,
  setPlannedRepsMax,
  setPlannedWeight,
  setWasAdjusted,
} from '../lib/stats';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  NumberStepper,
  Textarea,
  useToast,
} from '../components/ui';
import { StartWorkoutDialog } from '../components/StartWorkoutDialog';
import { RestTimeField } from '../components/WheelPicker';

export default function ActiveSession() {
  const { active, workouts, sessions, updateActive, finishSession, discardSession } = useApp();
  const rest = useRestTimer();
  const navigate = useNavigate();
  const toast = useToast();
  const now = useNow(1000);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [addExerciseOpen, setAddExerciseOpen] = useState(false);
  const [pendingExercise, setPendingExercise] = useState<SessionExercise | null>(null);
  const [removeExerciseTarget, setRemoveExerciseTarget] = useState<SessionExercise | null>(null);
  const [removeSetTarget, setRemoveSetTarget] = useState<{
    exercise: SessionExercise;
    set: LoggedSet;
    index: number;
  } | null>(null);
  const [note, setNote] = useState('');
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [numberWarning, setNumberWarning] = useState<{
    title: string;
    message: string;
    revert: () => void;
  } | null>(null);
  const lastGoodNumbers = useRef<Map<string, number>>(new Map());
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const completedRef = useRef<Set<string> | null>(null);
  const highlightTimer = useRef<number | null>(null);

  // Highlight the next exercise when one is fully completed.
  useEffect(() => {
    if (!active) return;
    const completed = new Set(
      active.exercises
        .filter((ex) => ex.sets.length > 0 && ex.sets.every((s) => s.done))
        .map((ex) => ex.id),
    );
    const baseline = completedRef.current;
    completedRef.current = completed;
    if (baseline === null) return;
    const justCompleted = active.exercises.find((ex) => completed.has(ex.id) && !baseline.has(ex.id));
    if (!justCompleted) return;
    const index = active.exercises.findIndex((ex) => ex.id === justCompleted.id);
    const following = active.exercises.slice(index + 1).find((ex) => ex.sets.some((s) => !s.done));
    if (!following) return;
    setHighlighted(following.id);
    if (highlightTimer.current) window.clearTimeout(highlightTimer.current);
    highlightTimer.current = window.setTimeout(() => setHighlighted(null), 5000);
  }, [active]);

  useEffect(() => () => {
    if (highlightTimer.current) window.clearTimeout(highlightTimer.current);
  }, []);

  // Guarda o valor de cada campo numérico antes da edição, para desfazer um
  // número digitado errado quando o usuário escolhe conferir o aviso.
  useEffect(() => {
    if (!active) return;
    for (const exercise of active.exercises) {
      for (const set of exercise.sets) {
        const weightKey = `${set.id}:w`;
        const repsKey = `${set.id}:r`;
        if (!lastGoodNumbers.current.has(weightKey)) lastGoodNumbers.current.set(weightKey, set.weight);
        if (!lastGoodNumbers.current.has(repsKey)) lastGoodNumbers.current.set(repsKey, set.reps);
      }
    }
  }, [active]);

  const lastPerformance = useMemo(() => {
    const map = new Map<string, { weight: number; reps: number; date: number }>();
    const ordered = finishedSessions(sessions);
    for (const session of ordered) {
      for (const exercise of session.exercises) {
        const key = normalizeName(exercise.name);
        if (!key || map.has(key)) continue;
        const top = bestSet(exercise.sets);
        if (top.weight > 0 || top.reps > 0) {
          map.set(key, { weight: top.weight, reps: top.reps, date: session.startedAt });
        }
      }
    }
    return map;
  }, [sessions]);

  // Melhor série de cada exercício já registrada em treinos concluídos — a
  // referência para reconhecer um recorde no momento em que a série é marcada.
  const prByExercise = useMemo(() => {
    const map = new Map<string, { weight: number; reps: number }>();
    for (const record of personalRecords(sessions)) {
      map.set(normalizeName(record.exercise), { weight: record.weight, reps: record.reps });
    }
    return map;
  }, [sessions]);

  /** Série concluída que supera o melhor registro anterior do exercício. */
  const isRecordSet = (exercise: SessionExercise, set: LoggedSet) => {
    const previousBest = prByExercise.get(normalizeName(exercise.name));
    if (!previousBest || !set.done || set.weight <= 0) return false;
    return (
      set.weight > previousBest.weight ||
      (set.weight === previousBest.weight && set.reps > previousBest.reps)
    );
  };

  // Sugestão de progressão por exercício, calculada a partir do último treino
  // concluído que registrou aquele exercício.
  const progression = useMemo(() => {
    const map = new Map<string, LoadAdvice>();
    for (const exercise of active?.exercises ?? []) {
      const key = normalizeName(exercise.name);
      if (!key || map.has(key)) continue;
      const advice = loadAdviceFor(sessions, exercise.name);
      if (advice) map.set(key, advice);
    }
    return map;
  }, [active?.exercises, sessions]);

  if (!active) {
    return (
      <div className="animate-fade-up space-y-4">
        <header>
          <h1 className="text-[26px] font-bold tracking-[-0.03em] text-white sm:text-[30px]">Treino atual</h1>
          <p className="mt-1 text-[13px] text-neutral-500">Nenhuma sessão em andamento.</p>
        </header>
        <EmptyState
          icon={<Timer size={26} />}
          title="Pronto para começar?"
          description="Escolha uma divisão para iniciar. Suas séries, cargas e descansos serão registrados automaticamente."
          action={
            <>
              <Button onClick={() => setPickerOpen(true)}>
                <Play size={16} fill="currentColor" /> Iniciar treino
              </Button>
              <Link to="/treinos">
                <Button variant="secondary">
                  <Dumbbell size={16} /> Meus treinos
                </Button>
              </Link>
            </>
          }
        />
        <StartWorkoutDialog open={pickerOpen} onClose={() => setPickerOpen(false)} />
      </div>
    );
  }

  const workoutColor = accentColor(workouts.find((w) => w.id === active.workoutId)?.accent ?? 0);
  const totalSets = active.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
  const doneSets = active.exercises.reduce((acc, ex) => acc + exerciseDoneSets(ex), 0);
  const adjustedSets = active.exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((set) => set.done && setWasAdjusted(set)).length,
    0,
  );
  const elapsed = now - active.startedAt;
  const progress = pct(doneSets, totalSets);
  const nextExercise = active.exercises.find((ex) => ex.sets.some((s) => !s.done)) ?? null;

  const patchSet = (exerciseId: string, setId: string, patch: Partial<LoggedSet>) => {
    updateActive((session) => ({
      ...session,
      exercises: session.exercises.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        const sets = ex.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set));
        return {
          ...ex,
          sets,
          // Aquecimento acompanha a carga efetiva enquanto a série não foi concluída.
          warmups: patch.weight !== undefined ? syncWorkWarmups(ex.warmups, sets) : ex.warmups,
        };
      }),
    }));
  };

  const patchExercise = (exerciseId: string, patch: Partial<SessionExercise>) => {
    updateActive((session) => ({
      ...session,
      exercises: session.exercises.map((ex) => (ex.id === exerciseId ? { ...ex, ...patch } : ex)),
    }));
  };

  const reviewWeight = (exercise: SessionExercise, set: LoggedSet, value: number) => {
    const key = `${set.id}:w`;
    const check = checkWeightValue(value, exerciseWeightReference(sessions, exercise.name));
    if (!check.suspicious) {
      lastGoodNumbers.current.set(key, value);
      return;
    }
    const previous = lastGoodNumbers.current.get(key) ?? set.weight;
    setNumberWarning({
      title: 'Conferir carga realizada?',
      message: check.message,
      revert: () => patchSet(exercise.id, set.id, { weight: previous }),
    });
  };

  const reviewReps = (exercise: SessionExercise, set: LoggedSet, value: number) => {
    const key = `${set.id}:r`;
    const check = checkRepsValue(value, setPlannedReps(set));
    if (!check.suspicious) {
      lastGoodNumbers.current.set(key, value);
      return;
    }
    const previous = lastGoodNumbers.current.get(key) ?? set.reps;
    setNumberWarning({
      title: 'Conferir repetições?',
      message: check.message,
      revert: () => patchSet(exercise.id, set.id, { reps: previous }),
    });
  };

  const toggleSet = (exercise: SessionExercise, set: LoggedSet, setIndex: number) => {
    const nextDone = !set.done;
    patchSet(exercise.id, set.id, { done: nextDone, completedAt: nextDone ? Date.now() : null });
    if (!nextDone) return;

    const key = normalizeName(exercise.name);
    const previousBest = prByExercise.get(key);
    const sessionBest = (active?.exercises ?? [])
      .filter((item) => normalizeName(item.name) === key)
      .flatMap((item) => item.sets)
      .filter((item) => item.done && item.id !== set.id)
      .reduce(
        (acc, item) =>
          item.weight > acc.weight || (item.weight === acc.weight && item.reps > acc.reps)
            ? { weight: item.weight, reps: item.reps }
            : acc,
        { weight: 0, reps: 0 },
      );
    const beats = (value: { weight: number; reps: number }, target: { weight: number; reps: number }) =>
      value.weight > target.weight || (value.weight === target.weight && value.reps > target.reps);

    // Um segundo recorde na mesma sessão também conta: a série precisa superar
    // o histórico e a melhor série já feita hoje. O "antes" mostra a referência
    // mais alta entre as duas (a série da própria sessão, quando for o caso).
    const baseline =
      sessionBest.weight === 0 || beats(previousBest ?? { weight: 0, reps: 0 }, sessionBest)
        ? previousBest
        : sessionBest;
    if (
      previousBest &&
      set.weight > 0 &&
      beats(set, previousBest) &&
      (sessionBest.weight === 0 || beats(set, sessionBest))
    ) {
      toast.show(
        `Novo recorde em ${exercise.name}: ${formatWeight(set.weight)} × ${set.reps} (antes ${formatWeight(
          (baseline ?? previousBest).weight,
        )} × ${(baseline ?? previousBest).reps})`,
      );
    }

    rest.start(exercise.restSec, `${exercise.name} · série ${setIndex + 1}`, exercise.id);
  };

  const toggleWarmup = (exercise: SessionExercise, warmup: LoggedWarmup, index: number) => {
    const nextDone = !warmup.done;
    updateActive((session) => ({
      ...session,
      exercises: session.exercises.map((ex) =>
        ex.id === exercise.id
          ? {
              ...ex,
              warmups: (ex.warmups ?? []).map((item) =>
                item.id === warmup.id
                  ? { ...item, done: nextDone, completedAt: nextDone ? Date.now() : null }
                  : item,
              ),
            }
          : ex,
      ),
    }));
    if (!nextDone) return;
    rest.start(warmup.restSec, `${exercise.name} · reconhecimento ${index + 1}`, exercise.id);
  };

  const addSet = (exercise: SessionExercise) => {
    const lastSet = exercise.sets[exercise.sets.length - 1];
    const newSet: LoggedSet = {
      id: uid(),
      plannedReps: lastSet?.reps ?? 10,
      plannedRepsMax: lastSet?.plannedRepsMax,
      plannedWeight: lastSet?.weight ?? 0,
      reps: lastSet?.reps ?? 10,
      weight: lastSet?.weight ?? 0,
      done: false,
      completedAt: null,
    };
    updateActive((session) => ({
      ...session,
      exercises: session.exercises.map((ex) =>
        ex.id === exercise.id ? { ...ex, sets: [...ex.sets, newSet] } : ex,
      ),
    }));
  };

  const removeSet = (exercise: SessionExercise, setId: string) => {
    updateActive((session) => ({
      ...session,
      exercises: session.exercises.map((ex) =>
        ex.id === exercise.id ? { ...ex, sets: ex.sets.filter((s) => s.id !== setId) } : ex,
      ),
    }));
  };

  const scrollTo = (exerciseId: string) => {
    const node = cardRefs.current.get(exerciseId);
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFinish = () => {
    // Sem nenhuma série concluída não há o que salvar: encerra sem gravar no histórico.
    if (doneSets === 0) {
      rest.skip();
      void discardSession();
      toast.show('Treino encerrado sem séries concluídas. Nada foi salvo.', 'info');
      navigate('/');
      return;
    }
    setNote(active.note);
    setFinishOpen(true);
  };

  const confirmFinish = () => {
    const finished = finishSession(note);
    setFinishOpen(false);
    rest.skip();
    if (finished) {
      toast.show('Treino salvo no histórico');
      navigate(`/historico/${finished.id}`);
    }
  };

  return (
    <div className="animate-fade-up space-y-4">
      {/* Header */}
      <header className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-lime">
              <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse-ring" /> Em andamento
            </p>
            <h1 className="mt-1 truncate text-[24px] font-bold leading-tight tracking-[-0.03em] text-white sm:text-[28px]">
              {active.workoutName}
            </h1>
            <p className="mt-1 flex items-center gap-3 text-[12px] text-neutral-400">
              <span className="flex items-center gap-1 tabular-nums">
                <Timer size={13} /> {formatStopwatch(elapsed)}
              </span>
              <span className="tabular-nums">
                {doneSets}/{totalSets} séries
              </span>
              <span className="tabular-nums">{formatWeight(sessionVolume(active))}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              variant="danger"
              size="sm"
              className="h-10 px-2.5 text-[11px]"
              onClick={() => setDiscardOpen(true)}
              aria-label="Descartar treino"
            >
              <Trash2 size={14} /> Descartar
            </Button>
            <Button size="sm" onClick={handleFinish} className="h-10">
              <Flag size={14} /> Finalizar
            </Button>
          </div>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
          <div
            className="h-full rounded-full bg-lime transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </header>

      {/* Exercise navigation */}
      <div className="hide-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {active.exercises.map((exercise, index) => {
          const done = exerciseDoneSets(exercise);
          const isDone = done === exercise.sets.length && exercise.sets.length > 0;
          const isCurrent = exercise.id === nextExercise?.id;
          return (
            <button
              key={exercise.id}
              type="button"
              onClick={() => scrollTo(exercise.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                isDone
                  ? 'border-lime/30 bg-lime/10 text-lime'
                  : isCurrent
                    ? 'border-white/20 bg-white/[0.08] text-white'
                    : 'border-white/[0.07] bg-ink-850 text-neutral-400'
              }`}
            >
              {isDone ? <Check size={11} strokeWidth={3} /> : <span className="tabular-nums">{String(index + 1).padStart(2, '0')}</span>}
              <span className="max-w-[220px] truncate">{exercise.name}</span>
              <span className="tabular-nums text-[10px] opacity-60">
                {done}/{exercise.sets.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Exercises */}
      <div className="space-y-3">
        {active.exercises.map((exercise, index) => {
          const done = exerciseDoneSets(exercise);
          const isComplete = done === exercise.sets.length && exercise.sets.length > 0;
          const isNext = exercise.id === nextExercise?.id;
          const previous = lastPerformance.get(normalizeName(exercise.name));
          const isHighlighted = highlighted === exercise.id;
          const targetRange = Array.from(
            new Set(
              exercise.sets
                .filter((s) => s.plannedRepsMax && s.plannedRepsMax > s.plannedReps)
                .map((s) => formatReps(s.plannedReps, s.plannedRepsMax)),
            ),
          ).join('/');
          const warmups = exercise.warmups ?? [];
          const warmupsDone = warmups.filter((warmup) => warmup.done).length;
          const plannedTop = exercisePlannedTop(exercise);
          const advice = done === 0 ? (progression.get(normalizeName(exercise.name)) ?? null) : null;

          return (
            <div
              key={exercise.id}
              ref={(node) => {
                if (node) cardRefs.current.set(exercise.id, node);
                else cardRefs.current.delete(exercise.id);
              }}
              className="scroll-mt-20"
            >
              <Card
                className={`overflow-hidden transition-all duration-300 ${
                  isComplete
                    ? 'border-lime/20 bg-ink-850/80'
                    : isNext
                      ? 'border-white/[0.14] shadow-[0_0_0_1px_rgba(198,249,78,0.12)]'
                      : 'border-white/[0.05]'
                } ${isHighlighted ? 'ring-2 ring-lime/50' : ''}`}
              >
                <div className="flex items-start gap-3 border-b border-white/[0.06] p-3.5 sm:p-4">
                  <span
                    className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[11px] font-bold tabular-nums"
                    style={{
                      backgroundColor: isComplete ? `${workoutColor}22` : 'rgba(255,255,255,0.05)',
                      color: isComplete ? workoutColor : '#a3a3a3',
                    }}
                  >
                    {isComplete ? <Check size={15} strokeWidth={3} /> : String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="min-w-0 break-words text-[15px] font-semibold leading-snug text-white">
                        {exercise.name}
                      </h2>
                      {isComplete ? (
                        <span className="shrink-0 rounded-full bg-lime/12 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-lime">
                          Concluído
                        </span>
                      ) : isNext ? (
                        <span className="shrink-0 rounded-full bg-white/[0.07] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-neutral-300">
                          Atual
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                      {exercise.muscleGroup || 'Grupo não definido'} · {done}/{exercise.sets.length} séries
                      {warmups.length > 0
                        ? ` · reconhecimento ${warmupsDone}/${warmups.length}`
                        : ''}
                      {targetRange ? ` · alvo ${targetRange} reps` : ''}
                      {plannedTop > 0 ? ` · planejado ${formatWeight(plannedTop)}` : ''}
                    </p>
                    {previous ? (
                      <p className="mt-1 truncate text-[11px] text-neutral-400">
                        Última vez:{' '}
                        <span className="font-medium text-neutral-300">
                          {formatWeight(previous.weight)} × {previous.reps}
                        </span>
                      </p>
                    ) : null}
                    {advice ? (
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] leading-snug">
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                            advice.trend === 'increase'
                              ? 'bg-lime/12 text-lime'
                              : 'bg-white/[0.06] text-neutral-300'
                          }`}
                        >
                          {advice.trend === 'increase' ? <TrendingUp size={10} /> : <Minus size={10} />}
                          {advice.trend === 'increase'
                            ? `Sugestão ${formatWeight(advice.weight)}`
                            : `Manter ${formatWeight(advice.weight)}`}
                        </span>
                        <span className="min-w-0 break-words text-neutral-500">{advice.reason}</span>
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[10px] font-medium text-neutral-500">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] px-2 py-1">
                        <Timer size={10} /> {formatRestTime(exercise.restSec)}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setRemoveExerciseTarget(exercise)}
                      aria-label={`Remover ${exercise.name} da sessão`}
                      className="grid h-6 w-6 place-items-center rounded-md text-neutral-500 transition-colors hover:bg-red-500/10 hover:text-red-300"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 p-3 sm:p-3.5">
                  {warmups.length > 0 ? (
                    <div className="rounded-2xl border border-amber-400/15 bg-amber-400/[0.04] p-2">
                      <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/12 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-amber-300">
                          <Flame size={10} /> Séries de reconhecimento
                        </span>
                        <span className="text-[10px] tabular-nums text-neutral-500">
                          {warmupsDone}/{warmups.length} · aquecimento
                        </span>
                      </div>
                      <p className="mb-1.5 px-1 text-[9px] leading-relaxed text-neutral-500">
                        Aquecimento antes das séries efetivas: prepare a técnica e as articulações com carga mais leve.
                        Não conta no volume do treino.
                      </p>
                      <div className="space-y-1">
                        {warmups.map((warmup, warmupIndex) => (
                          <div
                            key={warmup.id}
                            className={`grid grid-cols-[56px_minmax(0,1fr)_minmax(0,1.15fr)_38px] items-center gap-1.5 rounded-xl px-1 py-1 transition-colors ${
                              warmup.done ? 'bg-amber-400/[0.08]' : ''
                            }`}
                          >
                            <span className="flex min-w-0 flex-col leading-tight">
                              <span className="text-[11px] font-semibold tabular-nums text-amber-200">
                                {formatPercent(warmup.percent)}
                              </span>
                              <span className="truncate text-[9px] tabular-nums text-neutral-500">
                                {formatRestTime(warmup.restSec)}
                              </span>
                            </span>
                            <span className="rounded-xl border border-white/[0.08] bg-ink-900/80 py-2.5 text-center text-[12px] font-semibold tabular-nums text-neutral-200">
                              {formatWeight(warmup.weight)}
                            </span>
                            <NumberStepper
                              dense
                              value={warmup.reps}
                              onChange={(value) =>
                                updateActive((session) => ({
                                  ...session,
                                  exercises: session.exercises.map((ex) =>
                                    ex.id === exercise.id
                                      ? {
                                          ...ex,
                                          warmups: (ex.warmups ?? []).map((item) =>
                                            item.id === warmup.id ? { ...item, reps: value } : item,
                                          ),
                                        }
                                      : ex,
                                  ),
                                }))
                              }
                              min={0}
                              max={500}
                              suffix="rep"
                              label={`repetições do reconhecimento ${warmupIndex + 1}`}
                            />
                            <button
                              type="button"
                              onClick={() => toggleWarmup(exercise, warmup, warmupIndex)}
                              aria-label={`${
                                warmup.done ? 'Desmarcar' : 'Concluir'
                              } reconhecimento ${warmupIndex + 1}`}
                              aria-pressed={warmup.done}
                              className={`grid h-9 w-9 place-items-center justify-self-end rounded-full border transition-all active:scale-95 ${
                                warmup.done
                                  ? 'border-amber-300 bg-amber-300 text-ink-950'
                                  : 'border-white/15 bg-white/[0.04] text-neutral-600 hover:border-amber-300/60 hover:text-amber-200'
                              }`}
                            >
                              <Check size={16} strokeWidth={3} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between px-0.5 pt-1">
                    <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
                      Séries efetivas
                    </span>
                    <span className="text-[9px] tabular-nums text-neutral-600">
                      {done}/{exercise.sets.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-[24px_1fr_1fr_44px] items-center gap-1.5 px-0.5 pb-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-neutral-600">
                    <span>Série</span>
                    <span className="text-center">Carga</span>
                    <span className="text-center">Reps</span>
                    <span />
                  </div>

                  {exercise.sets.map((set, setIndex) => (
                    <div
                      key={set.id}
                      className={`grid grid-cols-[24px_minmax(0,1fr)_44px] items-center gap-x-1.5 gap-y-1 rounded-xl px-1 py-1 transition-colors sm:grid-cols-[24px_1fr_1fr_44px] ${
                        set.done ? 'bg-lime/[0.06]' : ''
                      }`}
                    >
                      <span
                        className={`col-start-1 row-start-1 text-center text-[12px] font-semibold tabular-nums sm:col-start-auto sm:row-start-auto ${
                          set.done ? 'text-lime' : 'text-neutral-500'
                        }`}
                      >
                        {setIndex + 1}
                      </span>
                      <div className="col-start-2 row-start-1 min-w-0 sm:col-start-auto sm:row-start-auto">
                        <NumberStepper
                          dense
                          value={set.weight}
                          onChange={(value) => patchSet(exercise.id, set.id, { weight: value })}
                          onFocusValue={(value) => lastGoodNumbers.current.set(`${set.id}:w`, value)}
                          onCommit={(value) => reviewWeight(exercise, set, value)}
                          min={0}
                          max={1000}
                          step={2.5}
                          suffix="kg"
                          label={`carga da série ${setIndex + 1}`}
                        />
                      </div>
                      <div className="col-start-2 row-start-2 min-w-0 sm:col-start-auto sm:row-start-auto">
                        <NumberStepper
                          dense
                          value={set.reps}
                          onChange={(value) => patchSet(exercise.id, set.id, { reps: value })}
                          onFocusValue={(value) => lastGoodNumbers.current.set(`${set.id}:r`, value)}
                          onCommit={(value) => reviewReps(exercise, set, value)}
                          min={0}
                          max={500}
                          step={1}
                          suffix="rep"
                          label={`repetições da série ${setIndex + 1}${
                            set.plannedRepsMax
                              ? ` (alvo ${formatReps(set.plannedReps, set.plannedRepsMax)})`
                              : ''
                          }`}
                        />
                      </div>
                      <span className="col-span-full flex flex-wrap items-center gap-1 px-0.5 text-[10px] leading-tight tabular-nums text-neutral-600">
                        {isRecordSet(exercise, set) ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-lime/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-lime">
                            <Trophy size={9} /> Recorde
                          </span>
                        ) : null}
                        <span className="min-w-0">
                          {setWasAdjusted(set) ? 'Ajustada · ' : ''}planejado{' '}
                          {formatWeight(setPlannedWeight(set))} ×{' '}
                          {formatReps(setPlannedReps(set), setPlannedRepsMax(set))}
                        </span>
                        <label className="ml-auto flex shrink-0 items-center gap-1">
                          <span
                            className="text-[9px] font-semibold uppercase tracking-[0.1em] text-neutral-600"
                            title="RIR: repetições que sobraram no fim da série. 0 = falha."
                          >
                            RIR
                          </span>
                          <select
                            value={typeof set.rir === 'number' ? String(set.rir) : ''}
                            onChange={(event) =>
                              patchSet(exercise.id, set.id, {
                                rir: event.target.value === '' ? undefined : Number(event.target.value),
                              })
                            }
                            aria-label={`RIR da série ${setIndex + 1} (repetições que sobraram; 0 é falha)`}
                            title="Repetições que sobraram no fim da série. 0 = falha."
                            className="h-6 rounded-md border border-white/[0.08] bg-ink-900 px-1 text-[10px] tabular-nums text-neutral-300 outline-none focus:border-lime/60"
                          >
                            <option value="">—</option>
                            {[0, 1, 2, 3, 4, 5].map((value) => (
                              <option key={value} value={value}>
                                {value === 0 ? 'falha' : value === 5 ? '5+' : value}
                              </option>
                            ))}
                          </select>
                        </label>
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleSet(exercise, set, setIndex)}
                        aria-label={
                          set.done ? `Desmarcar série ${setIndex + 1}` : `Concluir série ${setIndex + 1}`
                        }
                        aria-pressed={set.done}
                        className={`col-start-3 row-span-2 row-start-1 grid h-11 w-11 self-center place-items-center rounded-full border transition-all active:scale-95 sm:col-start-auto sm:row-span-1 sm:row-start-auto ${
                          set.done
                            ? 'border-lime bg-lime text-ink-950'
                            : 'border-white/15 bg-white/[0.04] text-neutral-600 hover:border-lime/50 hover:text-lime'
                        }`}
                      >
                        <Check size={19} strokeWidth={3} />
                      </button>
                    </div>
                  ))}

                  <div className="flex items-center justify-between gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => addSet(exercise)}
                      className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium text-neutral-400 transition-colors hover:bg-white/[0.05] hover:text-white"
                    >
                      <Plus size={13} /> Série extra
                    </button>
                    <div className="flex items-center gap-1.5">
                      {exercise.sets.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            const last = exercise.sets[exercise.sets.length - 1];
                            if (last && !last.done) {
                              setRemoveSetTarget({
                                exercise,
                                set: last,
                                index: exercise.sets.length - 1,
                              });
                            }
                          }}
                          aria-label="Remover última série"
                          className="grid h-8 w-8 place-items-center rounded-lg text-neutral-600 transition-colors hover:bg-red-500/10 hover:text-red-300"
                        >
                          <Trash2 size={13} />
                        </button>
                      ) : null}
                      <div className="w-[148px]">
                        <RestTimeField
                          compact
                          value={exercise.restSec}
                          onChange={(value) => patchExercise(exercise.id, { restSec: value })}
                          label="Descanso do exercício"
                        />
                      </div>
                    </div>
                  </div>

                  <details className="group pt-1">
                    <summary className="flex cursor-pointer list-none items-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-300">
                      <ChevronRight size={12} className="transition-transform group-open:rotate-90" />
                      {exercise.notes ? 'Observações' : 'Adicionar observação'}
                    </summary>
                    <Textarea
                      value={exercise.notes}
                      onChange={(event) => patchExercise(exercise.id, { notes: event.target.value })}
                      placeholder="Anotações sobre este exercício…"
                      className="mt-2 min-h-[56px] text-[13px]"
                    />
                  </details>
                </div>
              </Card>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setAddExerciseOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/[0.14] bg-white/[0.02] px-4 py-3 text-[12px] font-medium text-neutral-400 transition-colors hover:border-lime/40 hover:text-lime"
      >
        <Plus size={15} /> Adicionar exercício
      </button>

      <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.06] bg-ink-900/50 px-4 py-3 text-[12px] text-neutral-400">
        <span className="flex items-center gap-1.5">
          <CircleCheck size={14} className="text-lime" />
          {doneSets === totalSets ? 'Todas as séries concluídas!' : `Faltam ${totalSets - doneSets} séries`}
        </span>
        <span className="tabular-nums">{formatStopwatch(elapsed)}</span>
      </div>

      {/* Finish modal */}
      <Modal
        open={finishOpen}
        onClose={() => setFinishOpen(false)}
        title="Finalizar treino"
        description="Confira o resumo da sessão antes de salvar no histórico."
        footer={
          <div className="flex gap-2">
            <Button variant="cancel" block onClick={() => setFinishOpen(false)}>
              Continuar treinando
            </Button>
            <Button block onClick={confirmFinish}>
              <Check size={16} /> Salvar treino
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/[0.06] bg-ink-900/70 p-3">
            <SummaryMetric label="Duração" value={formatStopwatch(elapsed)} />
            <SummaryMetric label="Séries" value={`${doneSets}/${totalSets}`} />
            <SummaryMetric label="Volume" value={`${Math.round(sessionVolume(active))} kg`} />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-ink-900/50 px-3 py-2.5 text-[11px]">
            <span className="min-w-0 text-neutral-400">
              <span className="font-semibold text-white">
                {doneSets - adjustedSets} de {doneSets}
              </span>{' '}
              {doneSets === 1 ? 'série como planejado' : 'séries como planejado'}
            </span>
            {adjustedSets > 0 ? (
              <span className="shrink-0 rounded-full bg-amber-400/12 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                {adjustedSets} {adjustedSets === 1 ? 'ajustada' : 'ajustadas'}
              </span>
            ) : (
              <span className="shrink-0 text-[10px] font-semibold text-lime">tudo no plano</span>
            )}
          </div>
          <div className="space-y-1.5">
            {active.exercises
              .filter((ex) => ex.sets.some((s) => s.done))
              .map((ex) => (
                <div key={ex.id} className="flex items-center justify-between gap-3 px-1 text-[12px]">
                  <span className="truncate text-neutral-300">{ex.name}</span>
                  <span className="shrink-0 tabular-nums text-neutral-500">
                    {exerciseDoneSets(ex)}/{ex.sets.length} séries
                    {(ex.warmups?.length ?? 0) > 0
                      ? ` · ${ex.warmups?.filter((warmup) => warmup.done).length ?? 0} séries de aquecimento`
                      : ''}
                  </span>
                </div>
              ))}
          </div>
          <div>
            <label htmlFor="session-note" className="mb-1.5 block text-[12px] font-medium text-neutral-400">
              Observações da sessão (opcional)
            </label>
            <Textarea
              id="session-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Como foi o treino? Sensação, dores, energia…"
            />
          </div>
        </div>
      </Modal>

      <AddSessionExerciseModal
        open={addExerciseOpen}
        onClose={() => setAddExerciseOpen(false)}
        onAdd={(exercise) => {
          setAddExerciseOpen(false);
          setPendingExercise(exercise);
        }}
      />

      <ConfirmDialog
        open={pendingExercise !== null}
        danger={false}
        title="Adicionar exercício?"
        message={
          <>
            <strong>{pendingExercise?.name}</strong> entra no fim da sessão com {pendingExercise?.sets.length}{' '}
            {pendingExercise?.sets.length === 1 ? 'série' : 'séries'} de {pendingExercise?.sets[0]?.plannedReps} reps
            {pendingExercise && pendingExercise.sets[0]?.plannedWeight > 0
              ? ` a ${formatWeight(pendingExercise.sets[0].plannedWeight)}`
              : ''}
            . As séries já registradas continuam iguais.
          </>
        }
        confirmLabel="Adicionar"
        onCancel={() => setPendingExercise(null)}
        onConfirm={() => {
          if (pendingExercise) {
            updateActive((session) => ({
              ...session,
              exercises: [...session.exercises, pendingExercise],
            }));
            toast.show(`${pendingExercise.name} adicionado à sessão`);
          }
          setPendingExercise(null);
        }}
      />

      <ConfirmDialog
        open={removeExerciseTarget !== null}
        title="Remover exercício?"
        message={
          <>
            As séries registradas de <strong>{removeExerciseTarget?.name}</strong> serão descartadas desta sessão. Os
            outros exercícios e o tempo do treino continuam como estão.
          </>
        }
        confirmLabel="Remover exercício"
        onCancel={() => setRemoveExerciseTarget(null)}
        onConfirm={() => {
          if (removeExerciseTarget) {
            updateActive((session) => ({
              ...session,
              exercises: session.exercises.filter((item) => item.id !== removeExerciseTarget.id),
            }));
            toast.show(`${removeExerciseTarget.name} removido da sessão`, 'info');
          }
          setRemoveExerciseTarget(null);
        }}
      />

      <ConfirmDialog
        open={removeSetTarget !== null}
        title="Remover série?"
        message={
          <>
            A série <strong>{removeSetTarget ? removeSetTarget.index + 1 : ''}</strong> de{' '}
            <strong>{removeSetTarget?.exercise.name || 'exercício'}</strong> (
            {removeSetTarget
              ? `${formatWeight(removeSetTarget.set.weight)} × ${removeSetTarget.set.reps} reps`
              : ''}
            ) será removida desta sessão.
          </>
        }
        confirmLabel="Remover série"
        onCancel={() => setRemoveSetTarget(null)}
        onConfirm={() => {
          if (removeSetTarget) removeSet(removeSetTarget.exercise, removeSetTarget.set.id);
          setRemoveSetTarget(null);
        }}
      />

      <ConfirmDialog
        open={numberWarning !== null}
        danger={false}
        title={numberWarning?.title ?? 'Conferir valor'}
        message={
          <>
            {numberWarning?.message} Se estiver certo, mantenha o valor registrado.
          </>
        }
        confirmLabel="Manter valor"
        cancelLabel="Conferir"
        onCancel={() => {
          numberWarning?.revert();
          setNumberWarning(null);
        }}
        onConfirm={() => setNumberWarning(null)}
      />

      <ConfirmDialog
        open={discardOpen}
        title="Descartar treino atual?"
        message="Todas as séries registradas nesta sessão serão perdidas. Esta ação não pode ser desfeita."
        confirmLabel="Descartar"
        onCancel={() => setDiscardOpen(false)}
        onConfirm={() => {
          setDiscardOpen(false);
          rest.skip();
          void discardSession();
          toast.show('Treino descartado', 'info');
          navigate('/');
        }}
      />
    </div>
  );
}

function syncWorkWarmups(
  warmups: LoggedWarmup[] | undefined,
  sets: LoggedSet[],
): LoggedWarmup[] | undefined {
  if (!warmups || warmups.length === 0) return warmups;
  const workWeight = maxSetWeight(sets);
  return warmups.map((warmup) =>
    warmup.basis === 'work' && !warmup.done
      ? { ...warmup, weight: warmupCalculatedLoad('work', { workWeight }, warmup.percent) ?? 0 }
      : warmup,
  );
}

function SummaryMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center">
      <p className="text-[9px] uppercase tracking-[0.12em] text-neutral-500">{label}</p>
      <p className="mt-0.5 text-[14px] font-semibold tabular-nums text-white">{value}</p>
    </div>
  );
}

export function SessionStatusBadge({ session }: { session: Session }) {
  if (session.finishedAt) return <Badge color="#c6f94e">Concluído</Badge>;
  return <Badge color="#ff9d2f">Em andamento</Badge>;
}

/** Exercício criado no meio do treino, sem sair da sessão em andamento. */
function AddSessionExerciseModal({
  open,
  onClose,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (exercise: SessionExercise) => void;
}) {
  const { settings } = useApp();
  const [name, setName] = useState('');
  const [group, setGroup] = useState('');
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(10);
  const [weight, setWeight] = useState(0);
  const [rest, setRest] = useState(settings.defaultRestSec);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName('');
    setGroup('');
    setSets(3);
    setReps(10);
    setWeight(0);
    setRest(settings.defaultRestSec);
    setError('');
  }, [open, settings.defaultRestSec]);

  const submit = () => {
    if (!name.trim()) {
      setError('Informe o nome do exercício.');
      return;
    }
    if (sets < 1) {
      setError('Inclua pelo menos uma série.');
      return;
    }
    onAdd({
      id: uid(),
      name: name.trim(),
      muscleGroup: group.trim(),
      restSec: rest,
      notes: '',
      warmups: [],
      sets: Array.from({ length: sets }, () => ({
        id: uid(),
        plannedReps: reps,
        plannedWeight: weight,
        reps,
        weight,
        done: false,
        completedAt: null,
      })),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Adicionar exercício"
      description="Ele entra no fim da sessão, sem mexer no que já foi registrado."
      footer={
        <div className="flex gap-2">
          <Button variant="cancel" block onClick={onClose}>
            Cancelar
          </Button>
          <Button block onClick={submit}>
            <Plus size={16} /> Adicionar
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <Field label="Nome do exercício">
          <Input
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError('');
            }}
            placeholder="Ex: Supino reto"
            autoFocus
          />
        </Field>
        <Field label="Grupo muscular">
          <Input
            value={group}
            onChange={(event) => setGroup(event.target.value)}
            placeholder="Ex: Peito"
            list="session-muscle-groups"
          />
          <datalist id="session-muscle-groups">
            {MUSCLE_GROUPS.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </Field>
        <div className="grid grid-cols-3 gap-1.5">
          <Field label="Séries">
            <NumberStepper
              compact
              value={sets}
              onChange={setSets}
              min={1}
              max={20}
              label="séries"
            />
          </Field>
          <Field label="Reps">
            <NumberStepper
              compact
              value={reps}
              onChange={setReps}
              min={1}
              max={200}
              label="repetições"
            />
          </Field>
          <Field label="Carga">
            <NumberStepper
              compact
              value={weight}
              onChange={setWeight}
              min={0}
              max={500}
              step={2.5}
              label="carga"
            />
          </Field>
        </div>
        <Field label="Descanso entre séries">
          <RestTimeField value={rest} onChange={setRest} label="Descanso do exercício" />
        </Field>
        {error ? <p className="text-[11px] text-red-300">{error}</p> : null}
      </div>
    </Modal>
  );
}
