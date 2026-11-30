import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronRight,
  Copy,
  Dumbbell,
  Eye,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../lib/store';
import type { Workout } from '../lib/types';
import { ACCENTS, accentColor, formatInt, formatTime, formatWeekday } from '../lib/utils';
import { newWorkout, starterPlan } from '../lib/factories';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Modal,
  SectionTitle,
  useToast,
} from '../components/ui';
import { sessionSets, sessionVolume, sessionsInCurrentWeek } from '../lib/stats';
import { StartWorkoutDialog } from '../components/StartWorkoutDialog';

export default function Workouts() {
  const {
    workouts,
    sessions,
    active,
    saveWorkout,
    deleteWorkout,
    duplicateWorkout,
    addWorkouts,
    startSession,
  } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [toDelete, setToDelete] = useState<Workout | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);

  const createWorkout = async () => {
    setCreating(true);
    const workout = newWorkout({
      name: `Treino ${String.fromCharCode(65 + (workouts.length % 26))}`,
      accent: workouts.length % ACCENTS.length,
      exercises: [],
    });
    await saveWorkout(workout);
    setCreating(false);
    navigate(`/treinos/${workout.id}`);
  };

  const weekSessions = sessionsInCurrentWeek(sessions);

  const createStarterPlan = async () => {
    setPlanOpen(false);
    await addWorkouts(starterPlan());
    toast.show('Planilha A/B/C/D criada. Ajuste cargas e séries.');
  };

  return (
    <div className="animate-fade-up space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.03em] text-white sm:text-[30px]">Meus treinos</h1>
          <p className="mt-1 text-[13px] text-neutral-500">
            {workouts.length === 0
              ? 'Organize suas divisões musculares'
              : `${workouts.length} ${workouts.length === 1 ? 'divisão cadastrada' : 'divisões cadastradas'}`}
          </p>
        </div>
        <div className="flex gap-2">
          {workouts.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={() => setPickerOpen(true)}>
              <Play size={14} fill="currentColor" /> Iniciar
            </Button>
          ) : null}
          <Button size="sm" onClick={() => void createWorkout()} loading={creating}>
            <Plus size={15} /> Novo treino
          </Button>
        </div>
      </header>

      {weekSessions.length > 0 ? (
        <section>
          <SectionTitle
            action={
              <Link
                to="/historico"
                className="flex items-center gap-0.5 text-[11px] font-medium text-neutral-400 hover:text-lime"
              >
                Histórico <ChevronRight size={13} />
              </Link>
            }
          >
            Treinos da semana
          </SectionTitle>
          <Card className="overflow-hidden">
            <div className="divide-y divide-white/[0.06]">
              {weekSessions.map((session) => (
                <Link
                  key={session.id}
                  to={`/historico/${session.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03]"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-lime/10 text-lime">
                    <Dumbbell size={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-white">
                      {session.workoutName}
                    </span>
                    <span className="block truncate text-[11px] tabular-nums text-neutral-500">
                      {formatWeekday(session.startedAt)} · {formatTime(session.startedAt)} ·{' '}
                      {sessionSets(session)} {sessionSets(session) === 1 ? 'série' : 'séries'} ·{' '}
                      {formatInt(sessionVolume(session))} kg
                    </span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-neutral-600" />
                </Link>
              ))}
            </div>
          </Card>
        </section>
      ) : null}

      {workouts.length === 0 ? (
        <EmptyState
          icon={<Dumbbell size={26} />}
          title="Nenhum treino cadastrado"
          description="Crie divisões como “Treino A — Peito e tríceps” e adicione os exercícios com séries, repetições, carga e descanso."
          action={
            <>
              <Button onClick={() => void createWorkout()} loading={creating}>
                <Plus size={16} /> Criar primeiro treino
              </Button>
              <Button variant="secondary" onClick={() => setPlanOpen(true)}>
                <Sparkles size={15} /> Usar planilha A/B/C/D
              </Button>
            </>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {workouts.map((workout) => {
            const color = accentColor(workout.accent);
            const totalSets = workout.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
            const groups = Array.from(new Set(workout.exercises.map((ex) => ex.muscleGroup).filter(Boolean)));
            return (
              <Card key={workout.id} className="group relative overflow-hidden p-4 sm:p-5">
                <span className="absolute inset-y-5 left-0 w-[3px] rounded-r-full" style={{ backgroundColor: color }} />
                <div className="pl-2">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      to={`/treinos/${workout.id}/ver`}
                      aria-label={`Ver planejamento de ${workout.name}`}
                      className="group/title min-w-0"
                    >
                      <h2 className="truncate text-[16px] font-semibold tracking-[-0.01em] text-white transition-colors group-hover/title:text-lime">
                        {workout.name}
                      </h2>
                      <p className="mt-0.5 line-clamp-1 text-[12px] text-neutral-500">
                        {workout.description || 'Sem descrição'}
                      </p>
                      <span className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-[12px] font-semibold text-neutral-300 transition-colors group-hover/title:border-lime/40 group-hover/title:bg-lime/10 group-hover/title:text-lime">
                        <Eye size={14} /> Ver planejamento
                      </span>
                    </Link>
                    <Link
                      to={`/treinos/${workout.id}`}
                      aria-label={`Editar ${workout.name}`}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.06] text-neutral-400 transition-colors hover:bg-white/[0.12] hover:text-white"
                    >
                      <Pencil size={14} />
                    </Link>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {groups.length > 0 ? (
                      groups.slice(0, 4).map((group) => (
                        <Badge key={group} color={color}>
                          {group}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-[11px] text-neutral-600">Adicione exercícios</span>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                    <p className="text-[11px] text-neutral-500">
                      {workout.exercises.length} exercícios · {totalSets} séries
                    </p>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void duplicateWorkout(workout.id).then((copy) => copy && toast.show('Divisão duplicada'))}
                        aria-label={`Duplicar ${workout.name}`}
                        className="grid h-8 w-8 place-items-center rounded-lg text-neutral-500 transition-colors hover:bg-white/[0.06] hover:text-white"
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setToDelete(workout)}
                        aria-label={`Excluir ${workout.name}`}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-red-500/25 bg-red-500/10 text-red-300 transition-colors hover:bg-red-500/20 hover:text-red-200"
                      >
                        <Trash2 size={14} />
                      </button>
                      <Button
                        size="sm"
                        onClick={() => {
                          if (active) {
                            toast.show('Finalize o treino atual antes de iniciar outro.', 'error');
                            return;
                          }
                          startSession(workout);
                          navigate('/treino');
                        }}
                        disabled={workout.exercises.length === 0}
                        className="ml-1"
                      >
                        <Play size={13} fill="currentColor" /> Iniciar
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {workouts.length > 0 ? (
        <Link
          to="/evolucao"
          className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-ink-900/60 px-4 py-3 text-[13px] text-neutral-400 transition-colors hover:border-white/[0.12] hover:text-white"
        >
          <span>Compare cargas e acompanhe sua evolução por exercício</span>
          <ArrowUpRight size={16} />
        </Link>
      ) : null}

      <ConfirmDialog
        open={toDelete !== null}
        title="Excluir treino?"
        message={
          <>
            A divisão <strong>{toDelete?.name}</strong> e suas configurações de exercícios serão removidas. O
            histórico de sessões já concluídas é mantido.
          </>
        }
        confirmLabel="Excluir"
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) {
            void deleteWorkout(toDelete.id);
            toast.show('Treino excluído');
          }
          setToDelete(null);
        }}
      />

      <Modal
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        title="Usar planilha A/B/C/D"
        description="Quatro divisões de exemplo para começar rápido."
        size="sm"
        footer={
          <div className="flex gap-2">
            <Button variant="cancel" block onClick={() => setPlanOpen(false)}>
              Cancelar
            </Button>
            <Button block onClick={() => void createStarterPlan()}>
              <Sparkles size={15} /> Criar planilha
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-[12px] leading-relaxed text-neutral-400">
          <p>A planilha cria quatro treinos já montados:</p>
          <ul className="space-y-1.5 rounded-xl border border-white/[0.06] bg-ink-900/60 px-3 py-2.5 text-[12px]">
            <li>
              <span className="font-semibold text-neutral-200">A</span> — Peito e tríceps
            </li>
            <li>
              <span className="font-semibold text-neutral-200">B</span> — Costas e bíceps
            </li>
            <li>
              <span className="font-semibold text-neutral-200">C</span> — Pernas
            </li>
            <li>
              <span className="font-semibold text-neutral-200">D</span> — Ombros e abdômen
            </li>
          </ul>
          <p>
            Cada treino já vem com exercícios prontos, além de séries, repetições, cargas e tempo de descanso
            preenchidos.
          </p>
          <p className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2.5 text-[11px] text-amber-200/90">
            <strong className="font-semibold">Não é uma recomendação de treino.</strong> É um exemplo inicial:
            ajuste cargas, séries e exercícios ao seu objetivo antes de começar.
          </p>
        </div>
      </Modal>

      <StartWorkoutDialog open={pickerOpen} onClose={() => setPickerOpen(false)} />
    </div>
  );
}
