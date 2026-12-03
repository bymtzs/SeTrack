import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Dumbbell,
  GripVertical,
  Plus,
  Play,
  Save,
  Trash2,
} from 'lucide-react';
import { useApp } from '../lib/store';
import type { Exercise, WarmupBasis, WarmupPlan, Workout } from '../lib/types';
import {
  ACCENTS,
  MUSCLE_GROUPS,
  accentColor,
  formatReps,
  formatRestTime,
  formatWeight,
  maxSetWeight,
  uid,
} from '../lib/utils';
import { newExercise, newSet } from '../lib/factories';
import { checkWeightValue, exerciseWeightReference } from '../lib/insights';
import { WarmupSection } from '../components/WarmupSection';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  BackLink,
  EmptyState,
  Field,
  Input,
  Modal,
  NumberStepper,
  Switch,
  Textarea,
  useToast,
} from '../components/ui';
import { RestTimeField } from '../components/WheelPicker';

type SaveStatus = 'idle' | 'saving' | 'saved';

export default function WorkoutEditor() {
  const { id } = useParams<{ id: string }>();
  const { workouts, sessions, active, saveWorkout, deleteWorkout, startSession } = useApp();
  const workout = workouts.find((w) => w.id === id) ?? null;
  const navigate = useNavigate();
  const toast = useToast();

  const [draft, setDraft] = useState<Workout | null>(null);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [deleteExercise, setDeleteExercise] = useState<Exercise | null>(null);
  const [deleteWorkoutOpen, setDeleteWorkoutOpen] = useState(false);
  const [startConfirm, setStartConfirm] = useState(false);
  const [repsTarget, setRepsTarget] = useState<{
    exerciseId: string;
    setId: string;
    reps: number;
    repsMax?: number;
  } | null>(null);
  const [copyWarmupsFor, setCopyWarmupsFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [numberWarning, setNumberWarning] = useState<{
    title: string;
    message: string;
    revert: () => void;
  } | null>(null);
  const lastGoodNumbers = useRef<Map<string, number>>(new Map());

  const draftRef = useRef<Workout | null>(null);
  const savedRef = useRef<string>('');
  const skipSaveRef = useRef(false);

  useEffect(() => {
    if (!workout) return;
    const copy: Workout = JSON.parse(JSON.stringify(workout));
    setDraft(copy);
    draftRef.current = copy;
    savedRef.current = JSON.stringify(copy);
    setStatus('saved');
    setExpanded(new Set(copy.exercises.slice(0, 1).map((ex) => ex.id)));
    // reset only when a different workout is opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workout?.id]);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  // Último valor aceito de cada carga planejada, para poder desfazer um aviso.
  useEffect(() => {
    if (!draft) return;
    for (const exercise of draft.exercises) {
      for (const set of exercise.sets) {
        const key = `${set.id}:w`;
        if (!lastGoodNumbers.current.has(key)) lastGoodNumbers.current.set(key, set.weight);
      }
    }
  }, [draft]);

  useEffect(() => {
    if (!draft) return;
    const serialized = JSON.stringify(draft);
    if (serialized === savedRef.current) return;
    setStatus('saving');
    const timer = window.setTimeout(() => {
      void saveWorkout(draft).then(() => {
        savedRef.current = serialized;
        setStatus('saved');
      }).catch(() => {
        setStatus('idle');
        toast.show('Não foi possível salvar o treino.', 'error');
      });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [draft, saveWorkout, toast]);

  useEffect(() => () => {
    if (skipSaveRef.current) return;
    const current = draftRef.current;
    if (current) void saveWorkout(current).catch(() => undefined);
  }, [saveWorkout]);

  if (!workout || !draft) {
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

  const color = accentColor(draft.accent);
  const totalSets = draft.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);

  const patchWorkout = (patch: Partial<Workout>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const patchExercise = (exerciseId: string, patch: Partial<Exercise>) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            exercises: prev.exercises.map((ex) => (ex.id === exerciseId ? { ...ex, ...patch } : ex)),
          }
        : prev,
    );
  };

  const reviewPlanWeight = (exercise: Exercise, setId: string, value: number) => {
    const key = `${setId}:w`;
    const check = checkWeightValue(value, exerciseWeightReference(sessions, exercise.name));
    if (!check.suspicious) {
      lastGoodNumbers.current.set(key, value);
      return;
    }
    const previous = lastGoodNumbers.current.get(key) ?? value;
    setNumberWarning({
      title: 'Conferir carga planejada?',
      message: check.message,
      revert: () =>
        patchExercise(exercise.id, {
          sets: exercise.sets.map((s) => (s.id === setId ? { ...s, weight: previous } : s)),
        }),
    });
  };

  const moveExercise = (index: number, direction: -1 | 1) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const target = index + direction;
      if (target < 0 || target >= prev.exercises.length) return prev;
      const exercises = [...prev.exercises];
      [exercises[index], exercises[target]] = [exercises[target], exercises[index]];
      return { ...prev, exercises };
    });
  };

  const duplicateExercise = (exercise: Exercise) => {
    const copy: Exercise = {
      ...exercise,
      id: uid(),
      name: `${exercise.name} (cópia)`,
      sets: exercise.sets.map((set) => ({ ...set, id: uid() })),
      warmups: (exercise.warmups ?? []).map((warmup) => ({ ...warmup, id: uid() })),
    };
    setDraft((prev) => {
      if (!prev) return prev;
      const index = prev.exercises.findIndex((ex) => ex.id === exercise.id);
      const exercises = [...prev.exercises];
      exercises.splice(index + 1, 0, copy);
      return { ...prev, exercises };
    });
    setExpanded((prev) => new Set(prev).add(copy.id));
    toast.show('Exercício duplicado');
  };

  const removeExercise = (exerciseId: string) => {
    setDraft((prev) =>
      prev ? { ...prev, exercises: prev.exercises.filter((ex) => ex.id !== exerciseId) } : prev,
    );
  };

  const addExercise = (exercise: Exercise) => {
    setDraft((prev) => (prev ? { ...prev, exercises: [...prev.exercises, exercise] } : prev));
    setExpanded((prev) => new Set(prev).add(exercise.id));
    setAddOpen(false);
    toast.show('Exercício adicionado');
  };

  const toggleExpanded = (exerciseId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(exerciseId)) next.delete(exerciseId);
      else next.add(exerciseId);
      return next;
    });
  };

  const beginWorkout = () => {
    if (draft.exercises.length === 0) {
      toast.show('Adicione ao menos um exercício antes de iniciar.', 'error');
      return;
    }
    if (active) {
      setStartConfirm(true);
      return;
    }
    startSession({ ...draft, name: draft.name.trim() || 'Treino' });
    navigate('/treino');
  };

  const saveNow = async () => {
    setSaving(true);
    try {
      await saveWorkout(draft);
      savedRef.current = JSON.stringify(draft);
      setStatus('saved');
      toast.show('Treino salvo');
      navigate('/treinos');
    } catch {
      toast.show('Não foi possível salvar o treino.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-fade-up space-y-5 pb-4">
      <div className="flex items-center justify-between gap-3">
        <BackLink to="/treinos">Meus treinos</BackLink>
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-[11px] text-neutral-500 sm:flex">
            {status === 'saving' ? (
              <>
                <Save size={12} className="animate-pulse" /> Salvando…
              </>
            ) : (
              <>
                <Check size={12} className="text-lime" /> Salvo automaticamente
              </>
            )}
          </span>
          <Button size="sm" onClick={() => void saveNow()} loading={saving}>
            <Check size={15} /> Salvar
          </Button>
        </div>
      </div>

      <Card className="relative overflow-hidden p-5">
        <span className="absolute inset-x-0 top-0 h-[3px]" style={{ backgroundColor: color }} />
        <div className="space-y-3">
          <div>
            <input
              value={draft.name}
              onChange={(event) => patchWorkout({ name: event.target.value })}
              aria-label="Nome do treino"
              placeholder="Nome do treino"
              className="w-full bg-transparent text-[22px] font-bold tracking-[-0.02em] text-white placeholder:text-neutral-600 focus:outline-none"
            />
            <input
              value={draft.description}
              onChange={(event) => patchWorkout({ description: event.target.value })}
              aria-label="Descrição do treino"
              placeholder="Descrição (ex: Peito e tríceps)"
              className="mt-1 w-full bg-transparent text-[13px] text-neutral-400 placeholder:text-neutral-600 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5" role="group" aria-label="Cor da divisão">
              {ACCENTS.map((accent, index) => (
                <button
                  key={accent.name}
                  type="button"
                  aria-label={`Cor ${accent.name}`}
                  aria-pressed={draft.accent === index}
                  onClick={() => patchWorkout({ accent: index })}
                  className={`h-6 w-6 rounded-full transition-transform ${
                    draft.accent === index ? 'scale-110 ring-2 ring-white/70 ring-offset-2 ring-offset-ink-850' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: accent.value }}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-neutral-500">
                {draft.exercises.length} exercícios · {totalSets} séries
              </span>
              <Button size="sm" onClick={beginWorkout} disabled={draft.exercises.length === 0}>
                <Play size={13} fill="currentColor" /> Iniciar
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">Exercícios</h2>
          <Button variant="danger" size="sm" onClick={() => setDeleteWorkoutOpen(true)}>
            <Trash2 size={15} /> Excluir treino
          </Button>
        </div>

        {draft.exercises.length === 0 ? (
          <Card className="px-5 py-10 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.04] text-lime">
              <Dumbbell size={22} />
            </div>
            <p className="mt-3 text-[15px] font-semibold text-white">Nenhum exercício ainda</p>
            <p className="mx-auto mt-1 max-w-xs text-[12px] leading-relaxed text-neutral-500">
              Adicione os exercícios desta divisão com séries, repetições, carga e descanso individuais.
            </p>
            <Button size="sm" className="mt-4" onClick={() => setAddOpen(true)}>
              <Plus size={14} /> Adicionar exercício
            </Button>
          </Card>
        ) : (
          draft.exercises.map((exercise, index) => {
            const isOpen = expanded.has(exercise.id);
            const warmups = exercise.warmups ?? [];
            const warmupBasis = exercise.warmupRef ?? 'work';
            const summaryWeights = Array.from(new Set(exercise.sets.map((s) => formatWeight(s.weight))));
            const summaryReps = Array.from(
              new Set(exercise.sets.map((s) => formatReps(s.reps, s.repsMax))),
            ).join('/');
            return (
              <Card key={exercise.id} className="overflow-hidden">
                <div className="flex items-center gap-2 p-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.05] text-[11px] font-semibold tabular-nums text-neutral-400">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleExpanded(exercise.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-[14px] font-semibold leading-snug text-white">
                        {exercise.name || 'Exercício sem nome'}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-neutral-500">
                        {exercise.muscleGroup || 'Grupo não definido'} · {exercise.sets.length} ×{' '}
                        {summaryReps} reps ·{' '}
                        {summaryWeights.join(' / ')} · {formatRestTime(exercise.restSec)}
                        {warmups.length > 0
                          ? ` · ${warmups.length} ${
                              warmups.length === 1 ? 'série' : 'séries'
                            } de reconhecimento (aquecimento)`
                          : ''}
                      </span>
                    </span>
                    <ChevronDown
                      size={17}
                      className={`shrink-0 text-neutral-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                </div>

                {isOpen ? (
                  <div className="animate-fade-up space-y-4 border-t border-white/[0.06] p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Nome do exercício">
                        <Input
                          value={exercise.name}
                          onChange={(event) => patchExercise(exercise.id, { name: event.target.value })}
                          placeholder="Ex: Supino reto"
                          aria-label="Nome do exercício"
                        />
                      </Field>
                      <Field label="Grupo muscular">
                        <Input
                          value={exercise.muscleGroup}
                          onChange={(event) => patchExercise(exercise.id, { muscleGroup: event.target.value })}
                          placeholder="Ex: Peito"
                          list={`groups-${exercise.id}`}
                          aria-label="Grupo muscular"
                        />
                        <datalist id={`groups-${exercise.id}`}>
                          {MUSCLE_GROUPS.map((group) => (
                            <option key={group} value={group} />
                          ))}
                        </datalist>
                      </Field>
                    </div>

                    <Field label="Tempo de descanso" hint="Iniciado automaticamente ao concluir uma série.">
                      <RestTimeField
                        value={exercise.restSec}
                        onChange={(value) => patchExercise(exercise.id, { restSec: value })}
                      />
                    </Field>

                    <WarmupSection
                      warmups={warmups}
                      onChange={(next) => patchExercise(exercise.id, { warmups: next })}
                      basis={warmupBasis}
                      onBasisChange={(nextBasis) =>
                        patchExercise(exercise.id, { warmupRef: nextBasis })
                      }
                      workWeight={maxSetWeight(exercise.sets)}
                      oneRepMax={exercise.oneRepMax}
                      onOneRepMaxChange={(value) =>
                        patchExercise(exercise.id, { oneRepMax: value })
                      }
                      defaultRestSec={exercise.restSec}
                      onCopyFromWorkout={() => setCopyWarmupsFor(exercise.id)}
                    />

                    <div>
                      <div className="mb-2 hidden grid-cols-[30px_1fr_1fr_36px] items-center gap-2 px-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-500 sm:grid">
                        <span>Série</span>
                        <span>Carga</span>
                        <span>Reps</span>
                        <span />
                      </div>
                      <p className="mb-2 px-0.5 text-[10px] leading-relaxed text-neutral-600">
                        Toque nas repetições para usar uma faixa (ex: 8–12).
                      </p>
                      <div className="space-y-2">
                        {exercise.sets.map((set, setIndex) => (
                          <div
                            key={set.id}
                            className="grid grid-cols-[28px_minmax(0,1fr)_40px] items-center gap-x-2 gap-y-1.5 sm:grid-cols-[30px_1fr_1fr_36px] sm:gap-2"
                          >
                            <span className="col-start-1 row-start-1 text-[12px] font-semibold tabular-nums text-neutral-400 sm:col-start-auto sm:row-start-auto">
                              {setIndex + 1}
                            </span>
                            <div className="col-start-2 row-start-1 min-w-0 sm:col-start-auto sm:row-start-auto">
                              <NumberStepper
                                value={set.weight}
                                onChange={(value) =>
                                  patchExercise(exercise.id, {
                                    sets: exercise.sets.map((s) => (s.id === set.id ? { ...s, weight: value } : s)),
                                  })
                                }
                                onFocusValue={(value) => lastGoodNumbers.current.set(`${set.id}:w`, value)}
                                onCommit={(value) => reviewPlanWeight(exercise, set.id, value)}
                                min={0}
                                max={1000}
                                step={2.5}
                                suffix="kg"
                                label={`carga da série ${setIndex + 1}`}
                                compact
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setRepsTarget({
                                  exerciseId: exercise.id,
                                  setId: set.id,
                                  reps: set.reps,
                                  repsMax: set.repsMax,
                                })
                              }
                              aria-label={`Repetições da série ${setIndex + 1}: ${formatReps(set.reps, set.repsMax)}`}
                              className="col-start-2 row-start-2 flex h-10 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-white/[0.08] bg-ink-900/80 px-1 transition-colors hover:border-lime/40 focus:border-lime/60 focus:outline-none focus:ring-2 focus:ring-lime/15 sm:col-start-auto sm:row-start-auto"
                            >
                              <span className="text-[8px] font-semibold uppercase leading-none tracking-[0.1em] text-neutral-500">
                                reps
                              </span>
                              <span className="text-[13px] font-semibold leading-none tabular-nums text-white">
                                {formatReps(set.reps, set.repsMax)}
                              </span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Remover série ${setIndex + 1}`}
                              disabled={exercise.sets.length <= 1}
                              onClick={() =>
                                patchExercise(exercise.id, {
                                  sets: exercise.sets.filter((s) => s.id !== set.id),
                                })
                              }
                              className="col-start-3 row-span-2 row-start-1 grid h-10 w-9 self-center place-items-center rounded-lg text-neutral-500 transition-colors hover:bg-red-500/10 hover:text-red-300 disabled:opacity-30 sm:col-start-auto sm:row-span-1 sm:row-start-auto"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                      <Button
                        variant="add"
                        block
                        className="mt-2"
                        onClick={() => {
                          const last = exercise.sets[exercise.sets.length - 1];
                          patchExercise(exercise.id, {
                            sets: [
                              ...exercise.sets,
                              newSet(last?.reps ?? 10, last?.weight ?? 0, last?.repsMax),
                            ],
                          });
                        }}
                      >
                        <Plus size={14} /> Adicionar série
                      </Button>
                    </div>

                    <Field label="Observações (opcional)">
                      <Textarea
                        value={exercise.notes}
                        onChange={(event) => patchExercise(exercise.id, { notes: event.target.value })}
                        placeholder="Ex: pegada fechada, cadência lenta…"
                        className="min-h-[62px]"
                      />
                    </Field>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Mover para cima"
                          disabled={index === 0}
                          onClick={() => moveExercise(index, -1)}
                          className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.05] text-neutral-300 hover:bg-white/[0.1] disabled:opacity-30"
                        >
                          <ArrowUp size={15} />
                        </button>
                        <button
                          type="button"
                          aria-label="Mover para baixo"
                          disabled={index === draft.exercises.length - 1}
                          onClick={() => moveExercise(index, 1)}
                          className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.05] text-neutral-300 hover:bg-white/[0.1] disabled:opacity-30"
                        >
                          <ArrowDown size={15} />
                        </button>
                        <GripVertical size={14} className="ml-1 hidden text-neutral-700 sm:block" />
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="secondary" onClick={() => duplicateExercise(exercise)}>
                          <Copy size={13} /> Duplicar
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => setDeleteExercise(exercise)}>
                          <Trash2 size={13} /> Remover
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </Card>
            );
          })
        )}

        <Button variant="add" block onClick={() => setAddOpen(true)}>
          <Plus size={16} /> Adicionar exercício
        </Button>
      </section>

      <AddExerciseModal open={addOpen} onClose={() => setAddOpen(false)} onAdd={addExercise} />

      {copyWarmupsFor ? (
        <CopyWarmupsModal
          workouts={workouts}
          excludeExerciseId={copyWarmupsFor}
          onClose={() => setCopyWarmupsFor(null)}
          onPick={(source) => {
            patchExercise(copyWarmupsFor, {
              warmups: (source.warmups ?? []).map((warmup) => ({ ...warmup, id: uid() })),
              warmupRef: source.warmupRef ?? 'work',
              oneRepMax: source.oneRepMax,
            });
            setCopyWarmupsFor(null);
            toast.show('Reconhecimento copiado');
          }}
        />
      ) : null}

      {repsTarget ? (
        <RepsRangeModal
          key={repsTarget.setId}
          target={repsTarget}
          onClose={() => setRepsTarget(null)}
          onSave={(patch) => {
            const { exerciseId, setId } = repsTarget;
            setDraft((prev) =>
              prev
                ? {
                    ...prev,
                    exercises: prev.exercises.map((ex) =>
                      ex.id === exerciseId
                        ? {
                            ...ex,
                            sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
                          }
                        : ex,
                    ),
                  }
                : prev,
            );
            setRepsTarget(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={numberWarning !== null}
        danger={false}
        title={numberWarning?.title ?? 'Conferir carga'}
        message={
          <>
            {numberWarning?.message} Se estiver certo, mantenha o valor.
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
        open={deleteExercise !== null}
        title="Remover exercício?"
        message={
          <>
            <strong>{deleteExercise?.name || 'Este exercício'}</strong> será removido desta divisão.
          </>
        }
        confirmLabel="Remover"
        onCancel={() => setDeleteExercise(null)}
        onConfirm={() => {
          if (deleteExercise) {
            removeExercise(deleteExercise.id);
            toast.show('Exercício removido');
          }
          setDeleteExercise(null);
        }}
      />

      <ConfirmDialog
        open={deleteWorkoutOpen}
        title="Excluir treino?"
        message={
          <>
            A divisão <strong>{draft.name}</strong> será excluída permanentemente. Sessões já concluídas no
            histórico são mantidas.
          </>
        }
        confirmLabel="Excluir treino"
        onCancel={() => setDeleteWorkoutOpen(false)}
        onConfirm={() => {
          skipSaveRef.current = true;
          void deleteWorkout(draft.id);
          toast.show('Treino excluído');
          navigate('/treinos');
        }}
      />

      <ConfirmDialog
        open={startConfirm}
        title="Substituir treino em andamento?"
        message={
          <>
            Você tem <strong>{active?.workoutName}</strong> em andamento. Iniciar esta divisão descarta o
            progresso atual.
          </>
        }
        confirmLabel="Descartar e iniciar"
        onCancel={() => setStartConfirm(false)}
        onConfirm={() => {
          setStartConfirm(false);
          startSession({ ...draft, name: draft.name.trim() || 'Treino' });
          navigate('/treino');
        }}
      />
    </div>
  );
}

function CopyWarmupsModal({
  workouts,
  excludeExerciseId,
  onClose,
  onPick,
}: {
  workouts: Workout[];
  excludeExerciseId: string;
  onClose: () => void;
  onPick: (exercise: Exercise) => void;
}) {
  const options = workouts.flatMap((workout) =>
    workout.exercises
      .filter((exercise) => exercise.id !== excludeExerciseId && (exercise.warmups?.length ?? 0) > 0)
      .map((exercise) => ({ workoutName: workout.name, exercise })),
  );

  return (
    <Modal
      open
      onClose={onClose}
      title="Copiar séries de reconhecimento"
      description="Reaproveite as séries de aquecimento de um exercício de qualquer treino."
      size="sm"
    >
      {options.length === 0 ? (
        <p className="text-[12px] leading-relaxed text-neutral-500">
          Nenhum exercício com séries de reconhecimento ainda. Configure em um exercício e volte aqui.
        </p>
      ) : (
        <div className="space-y-1.5">
          {options.map(({ workoutName, exercise }) => (
            <button
              key={`${exercise.id}-${workoutName}`}
              type="button"
              onClick={() => onPick(exercise)}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-ink-900/70 px-3 py-2.5 text-left transition-colors hover:border-lime/40"
            >
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold text-white">{exercise.name}</span>
                <span className="block truncate text-[10px] text-neutral-500">
                  {workoutName} · {(exercise.warmups ?? []).length} séries ·{' '}
                  {(exercise.warmupRef ?? 'work') === '1rm' ? '1RM' : 'Carga de trabalho'}
                </span>
              </span>
              <Copy size={14} className="shrink-0 text-neutral-500" />
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}

function AddExerciseModal({
  open,
  onClose,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (exercise: Exercise) => void;
}) {
  const { settings } = useApp();
  const [name, setName] = useState('');
  const [group, setGroup] = useState('');
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(10);
  const [repsMax, setRepsMax] = useState(12);
  const [useRange, setUseRange] = useState(false);
  const [weight, setWeight] = useState(0);
  const [rest, setRest] = useState(90);
  const [warmups, setWarmups] = useState<WarmupPlan[]>([]);
  const [warmupBasis, setWarmupBasis] = useState<WarmupBasis>('work');
  const [oneRepMax, setOneRepMax] = useState<number | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setName('');
    setGroup('');
    setSets(3);
    setReps(10);
    setRepsMax(12);
    setUseRange(false);
    setWeight(0);
    setRest(settings.defaultRestSec);
    setWarmups([]);
    setWarmupBasis('work');
    setOneRepMax(undefined);
    setError('');
    // only reset when the dialog opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = () => {
    if (!name.trim()) {
      setError('Informe o nome do exercício.');
      return;
    }
    if (sets < 1) {
      setError('O exercício precisa de pelo menos uma série.');
      return;
    }
    onAdd(
      newExercise({
        name: name.trim(),
        muscleGroup: group.trim(),
        restSec: rest,
        sets: Array.from({ length: sets }, () =>
          newSet(reps, weight, useRange ? Math.max(repsMax, reps + 1) : undefined),
        ),
        warmups,
        warmupRef: warmupBasis,
        oneRepMax: warmupBasis === '1rm' ? oneRepMax : undefined,
      }),
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Adicionar exercício"
      description="Defina a configuração inicial. Você pode ajustar cada série depois."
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
            list="muscle-groups"
          />
          <datalist id="muscle-groups">
            {MUSCLE_GROUPS.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </Field>
        <div className={useRange ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-2 gap-3'}>
          <Field label="Séries">
            <NumberStepper
              compact={useRange}
              value={sets}
              onChange={setSets}
              min={1}
              max={20}
              label="séries"
            />
          </Field>
          <Field label={useRange ? 'Mín.' : 'Repetições'}>
            <NumberStepper
              compact={useRange}
              value={reps}
              onChange={(value) => {
                setReps(value);
                if (repsMax <= value) setRepsMax(value + 1);
              }}
              min={1}
              max={200}
              label="repetições mínimas"
            />
          </Field>
          {useRange ? (
            <Field label="Máx.">
              <NumberStepper
                compact
                value={repsMax}
                onChange={(value) => setRepsMax(Math.max(value, reps + 1))}
                min={reps + 1}
                max={500}
                label="repetições máximas"
              />
            </Field>
          ) : null}
        </div>
        <Switch
          checked={useRange}
          onChange={setUseRange}
          label="Faixa de repetições"
          description="Ex: 8 a 12 repetições por série."
        />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Carga inicial">
            <NumberStepper value={weight} onChange={setWeight} min={0} max={1000} step={2.5} suffix="kg" label="carga" />
          </Field>
          <Field label="Descanso">
            <RestTimeField value={rest} onChange={setRest} label="Descanso padrão do exercício" />
          </Field>
        </div>
        <WarmupSection
          warmups={warmups}
          onChange={setWarmups}
          basis={warmupBasis}
          onBasisChange={setWarmupBasis}
          workWeight={weight}
          oneRepMax={oneRepMax}
          onOneRepMaxChange={setOneRepMax}
          defaultRestSec={rest}
        />
        {error ? (
          <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-[12px] text-red-300">{error}</p>
        ) : null}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {MUSCLE_GROUPS.slice(0, 6).map((item) => (
            <button key={item} type="button" onClick={() => setGroup(item)}>
              <Badge color={group === item ? '#c6f94e' : undefined}>{item}</Badge>
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}

const REP_PRESETS: [number, number][] = [
  [6, 8],
  [8, 10],
  [8, 12],
  [10, 12],
  [12, 15],
  [15, 20],
];

function RepsRangeModal({
  target,
  onClose,
  onSave,
}: {
  target: { exerciseId: string; setId: string; reps: number; repsMax?: number };
  onClose: () => void;
  onSave: (patch: { reps: number; repsMax?: number }) => void;
}) {
  const hasRange = Boolean(target.repsMax && target.repsMax > target.reps);
  const [useRange, setUseRange] = useState(hasRange);
  const [min, setMin] = useState(target.reps);
  const [max, setMax] = useState(hasRange ? (target.repsMax as number) : target.reps + 2);

  return (
    <Modal
      open
      onClose={onClose}
      title="Repetições da série"
      description="Use um número fixo ou uma faixa, como 8 a 12 repetições."
      size="sm"
      footer={
        <div className="flex gap-2">
          <Button variant="cancel" block onClick={onClose}>
            Cancelar
          </Button>
          <Button
            block
            onClick={() =>
              onSave({
                reps: Math.max(0, min),
                repsMax: useRange ? Math.max(min + 1, max) : undefined,
              })
            }
          >
            Salvar
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <Switch
          checked={useRange}
          onChange={setUseRange}
          label="Usar faixa de repetições"
          description="Ex: 8 a 12 repetições nesta série."
        />
        <div className={useRange ? 'grid grid-cols-2 gap-3' : ''}>
          <Field label={useRange ? 'Mínimo' : 'Repetições'}>
            <NumberStepper
              value={min}
              onChange={(value) => {
                setMin(value);
                if (max <= value) setMax(value + 1);
              }}
              min={1}
              max={200}
              label="repetições mínimas"
            />
          </Field>
          {useRange ? (
            <Field label="Máximo">
              <NumberStepper
                value={max}
                onChange={(value) => setMax(Math.max(value, min + 1))}
                min={min + 1}
                max={500}
                label="repetições máximas"
              />
            </Field>
          ) : null}
        </div>
        {useRange ? (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {REP_PRESETS.map(([low, high]) => (
              <button
                key={`${low}-${high}`}
                type="button"
                onClick={() => {
                  setMin(low);
                  setMax(high);
                }}
                className={`rounded-full border px-3 py-1 text-[11px] font-medium tabular-nums transition-colors ${
                  min === low && max === high
                    ? 'border-lime/50 bg-lime/12 text-lime'
                    : 'border-white/[0.08] bg-white/[0.04] text-neutral-400 hover:text-white'
                }`}
              >
                {low}–{high}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
