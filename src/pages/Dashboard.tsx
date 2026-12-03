import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Dumbbell,
  Flame,
  Layers,
  Play,
  Plus,
  Timer,
  TrendingUp,
  Weight,
} from 'lucide-react';
import { useApp } from '../lib/store';
import {
  currentWeekRange,
  finishedSessions,
  sessionDuration,
  sessionSets,
  sessionVolume,
  sessionsInCurrentWeek,
  sessionsThisWeek,
  totalTrainingTime,
  weeklyMuscleGroups,
} from '../lib/stats';
import { goalLabel, goalWeeks, weeklyGoal, weeklyGoalProgress } from '../lib/goal';
import { loadProfile, type ProfileAnswers } from '../lib/profile';
import {
  accentColor,
  formatDuration,
  formatInt,
  formatShortDate,
  formatStopwatch,
  formatTime,
  formatWeekday,
  formatWeight,
  greeting,
  startOfDay,
} from '../lib/utils';
import { useNow } from '../lib/useNow';
import { Badge, Button, Card, Modal, SectionTitle, Select, useToast } from '../components/ui';
import { StartWorkoutDialog } from '../components/StartWorkoutDialog';

export default function Dashboard() {
  const { workouts, sessions, settings, active, startSession } = useApp();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [quickWorkoutId, setQuickWorkoutId] = useState('');
  const [weekSetsOpen, setWeekSetsOpen] = useState(false);
  const [weekWorkoutsOpen, setWeekWorkoutsOpen] = useState(false);
  const [profile, setProfile] = useState<ProfileAnswers | null>(null);
  const toast = useToast();
  const navigate = useNavigate();
  const now = useNow(1000);

  useEffect(() => {
    void loadProfile().then(setProfile);
  }, []);

  const history = finishedSessions(sessions);
  const last = history[0];
  const totalTime = totalTrainingTime(sessions);
  const totalSets = history.reduce((acc, s) => acc + sessionSets(s), 0);
  const totalVolume = history.reduce((acc, s) => acc + sessionVolume(s), 0);
  const weekCount = sessionsThisWeek(sessions);
  const goal = weeklyGoal(profile?.weeklyDays);
  const goalProgress = goal ? weeklyGoalProgress(sessions, goal) : null;
  const weekly = goalWeeks(sessions, 8, goal ? goal.min : Number.POSITIVE_INFINITY);
  const weekRange = currentWeekRange();
  // `weekRange.end` é o início da semana seguinte (limite exclusivo).
  const weekRangeLabel = `${formatShortDate(weekRange.start)} a ${formatShortDate(weekRange.end - 86400000)}`;
  const weekSessions = sessionsInCurrentWeek(sessions);
  const weekGroups = weeklyMuscleGroups(sessions);
  const weekSets = weekGroups.reduce((acc, group) => acc + group.sets, 0);
  const maxWeek = Math.max(1, ...weekly.map((w) => w.count));
  const today = Date.now();
  const dateLine = `${formatWeekday(today)} · ${new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'long',
  }).format(new Date(today))}`;
  const greetingName = settings.name.trim();

  const selectedQuick = workouts.find((w) => w.id === quickWorkoutId) ?? null;

  return (
    <div className="animate-fade-up space-y-6">
      {/* Header */}
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[12px] text-neutral-500">{dateLine}</p>
          <h1 className="mt-1 text-[27px] font-bold leading-tight tracking-[-0.03em] text-white sm:text-[32px]">
            {greeting()}
            {greetingName ? `, ${greetingName}` : ''}
          </h1>
        </div>
        <span className="hidden h-11 w-11 place-items-center rounded-2xl border border-white/[0.07] bg-ink-850 text-lime sm:grid">
          <Flame size={20} />
        </span>
      </header>

      {/* Active session banner */}
      {active ? (
        <Link
          to="/treino"
          className="group flex items-center gap-4 rounded-2.5xl border border-lime/25 bg-gradient-to-r from-lime/[0.11] to-transparent p-4 transition-colors hover:border-lime/45"
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-lime text-ink-950">
            <Timer size={22} strokeWidth={2.3} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-lime">
              Treino em andamento
            </span>
            <span className="mt-0.5 block truncate text-[15px] font-semibold text-white">{active.workoutName}</span>
            <span className="block text-[12px] tabular-nums text-neutral-400">
              {formatStopwatch(now - active.startedAt)} ·{' '}
              {active.exercises.reduce((acc, ex) => acc + ex.sets.filter((s) => s.done).length, 0)} séries feitas
            </span>
          </span>
          <ArrowRight size={20} className="text-lime transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : (
        /* Hero start card */
        <Card className="grain relative overflow-hidden p-5 sm:p-6">
          <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-sm">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-lime">Hoje</p>
              <h2 className="mt-1.5 text-[22px] font-bold leading-tight tracking-[-0.02em] text-white sm:text-[26px]">
                {workouts.length > 0 ? 'Pronto para o próximo treino?' : 'Comece registrando seu primeiro treino'}
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-neutral-400">
                {workouts.length > 0
                  ? 'Abra a divisão do dia e registre cada série com poucos toques.'
                  : 'Crie as divisões da sua rotina e acompanhe cargas e evolução.'}
              </p>
            </div>
            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto">
              <Button size="lg" onClick={() => setPickerOpen(true)} className="w-full sm:w-auto">
                <Play size={18} fill="currentColor" /> Iniciar treino
              </Button>
              {workouts.length > 0 ? (
                <div className="flex w-full items-stretch gap-2 sm:w-auto">
                  <div className="min-w-0 flex-1 sm:w-[190px]">
                    <Select
                      aria-label="Escolher o treino de hoje"
                      value={selectedQuick?.id ?? ''}
                      onChange={(event) => setQuickWorkoutId(event.target.value)}
                      className="h-11 text-[13px]"
                    >
                      <option value="">Treino de hoje…</option>
                      {workouts.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Button
                    variant="primary"
                    size="md"
                    className="w-11 px-0"
                    disabled={!selectedQuick}
                    onClick={() => {
                      if (!selectedQuick) return;
                      if (active) {
                        toast.show('Finalize o treino atual antes de iniciar outro.', 'error');
                        return;
                      }
                      if (selectedQuick.exercises.length === 0) {
                        toast.show('Adicione exercícios a este treino antes de iniciar.', 'error');
                        return;
                      }
                      startSession(selectedQuick);
                      setQuickWorkoutId('');
                      toast.show(`Treino iniciado: ${selectedQuick.name}`);
                      navigate('/treino');
                    }}
                    aria-label="Iniciar treino de hoje"
                  >
                    <Play size={14} fill="currentColor" />
                  </Button>
                </div>
              ) : (
                <Link to="/treinos">
                  <Button block>
                    <Plus size={16} /> Criar treinos
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Stats */}
      <section>
        <SectionTitle
          action={
            <span className="flex items-center gap-1 text-[11px] text-neutral-500">
              <TrendingUp size={12} className="text-lime" /> {weekCount} esta semana
            </span>
          }
        >
          Resumo
        </SectionTitle>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            icon={<Dumbbell size={17} />}
            label="Treinos"
            value={String(history.length)}
            hint="concluídos · ver esta semana"
            onClick={() => setWeekWorkoutsOpen(true)}
          />
          <StatCard icon={<Timer size={17} />} label="Tempo total" value={formatDuration(totalTime)} hint="de treino" />
          <StatCard
            icon={<Layers size={17} />}
            label="Séries"
            value={formatInt(totalSets)}
            hint="registradas · ver por grupo"
            onClick={() => setWeekSetsOpen(true)}
          />
          <StatCard
            icon={<Weight size={17} />}
            label="Volume"
            value={totalVolume >= 1000 ? `${formatInt(totalVolume / 1000)}t` : `${formatInt(totalVolume)}kg`}
            hint="levantadas"
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Last workout */}
        <section>
          <SectionTitle
            action={
              history.length > 0 ? (
                <Link to="/historico" className="flex items-center gap-0.5 text-[11px] font-medium text-neutral-400 hover:text-lime">
                  Ver histórico <ChevronRight size={13} />
                </Link>
              ) : undefined
            }
          >
            Último treino
          </SectionTitle>
          {last ? (
            <Link
              to={`/historico/${last.id}`}
              className="group block rounded-2.5xl border border-white/[0.06] bg-ink-850 p-5 transition-colors hover:border-white/[0.14]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                    <CalendarDays size={12} />
                    {startOfDay(last.startedAt) === startOfDay(Date.now())
                      ? 'Hoje'
                      : formatWeekday(last.startedAt)}{' '}
                    às {formatTime(last.startedAt)}
                  </p>
                  <h3 className="mt-1.5 truncate text-[17px] font-semibold tracking-[-0.01em] text-white">
                    {last.workoutName}
                  </h3>
                </div>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[0.06] text-neutral-400 transition-colors group-hover:bg-lime group-hover:text-ink-950">
                  <ChevronRight size={17} />
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 divide-x divide-white/[0.07] rounded-xl bg-ink-900/60 py-2.5">
                <MiniMetric label="Duração" value={formatDuration(sessionDuration(last))} />
                <MiniMetric label="Séries" value={String(sessionSets(last))} />
                <MiniMetric label="Volume" value={`${formatInt(sessionVolume(last))} kg`} />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {Array.from(new Set(last.exercises.map((ex) => ex.muscleGroup).filter(Boolean)))
                  .slice(0, 4)
                  .map((group) => (
                    <Badge key={group}>{group}</Badge>
                  ))}
              </div>
            </Link>
          ) : (
            <Card className="flex flex-col items-start gap-3 p-5">
              <p className="text-sm text-neutral-300">Nenhum treino registrado ainda.</p>
              <p className="-mt-1 text-[12px] leading-relaxed text-neutral-500">
                Assim que você concluir uma sessão, ela aparece aqui com duração, séries e volume.
              </p>
              <Button size="sm" onClick={() => setPickerOpen(true)}>
                <Play size={14} fill="currentColor" /> Iniciar agora
              </Button>
            </Card>
          )}
        </section>

        {/* Weekly consistency */}
        <section>
          <SectionTitle>Consistência</SectionTitle>
          <Card className="p-5">
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                  {goal ? 'Meta semanal' : 'Últimas 8 semanas'}
                </p>
                <p className="mt-1 text-2xl font-bold tracking-[-0.02em] text-white">
                  {weekCount}
                  <span className="ml-1 text-[12px] font-medium text-neutral-500">
                    {goal ? `de ${goalLabel(goal)} treinos` : 'nesta semana'}
                  </span>
                </p>
              </div>
              {goal && goalProgress ? (
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    goalProgress.met ? 'bg-lime/15 text-lime' : 'bg-white/[0.06] text-neutral-300'
                  }`}
                >
                  {goalProgress.met
                    ? 'Meta batida'
                    : `${Math.max(0, goal.min - weekCount)} para a meta`}
                </span>
              ) : (
                <span className="shrink-0 rounded-full bg-lime/10 px-2.5 py-1 text-[11px] font-semibold text-lime">
                  {weekCount} nesta semana
                </span>
              )}
            </div>
            {goal && goalProgress ? (
              <>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className="h-full rounded-full bg-lime transition-[width]"
                    style={{ width: `${Math.min(100, (weekCount / goal.min) * 100)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[10px] text-neutral-500">
                  {goalProgress.streak > 0
                    ? `${goalProgress.streak} ${goalProgress.streak === 1 ? 'semana seguida' : 'semanas seguidas'} batendo a meta`
                    : 'Nenhuma semana batendo a meta ainda'}
                </p>
              </>
            ) : null}
            <div className="mt-5 flex h-24 items-end gap-1.5">
              {weekly.map((week) => {
                const height = week.count === 0 ? 4 : Math.max(10, (week.count / maxWeek) * 100);
                const isCurrent = week.current;
                return (
                  <div key={week.label} className="group flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[10px] tabular-nums text-neutral-600 group-hover:text-neutral-400">
                      {week.count > 0 ? week.count : ''}
                    </span>
                    <div className="flex h-full w-full items-end">
                      <div
                        className={`w-full rounded-t-md transition-all ${week.met ? 'bg-lime' : week.count > 0 ? 'bg-lime/30' : 'bg-white/[0.07]'}`}
                        style={{ height: `${height}%` }}
                        title={`${week.count} treino(s) na semana de ${week.label}`}
                      />
                    </div>
                    <span className={`text-[9px] tabular-nums ${isCurrent ? 'text-lime' : 'text-neutral-600'}`}>
                      {week.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>
        </section>
      </div>

      {/* Quick access */}
      <section>
        <SectionTitle
          action={
            <Link to="/treinos" className="flex items-center gap-0.5 text-[11px] font-medium text-neutral-400 hover:text-lime">
              Ver todos <ChevronRight size={13} />
            </Link>
          }
        >
          Suas divisões
        </SectionTitle>
        {workouts.length === 0 ? (
          <Card className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-white">Nenhuma divisão cadastrada</p>
              <p className="mt-1 text-[12px] text-neutral-500">Crie de A a D ou monte sua própria rotina.</p>
            </div>
            <Link to="/treinos">
              <Button size="sm">
                <Plus size={14} /> Criar treino
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {workouts.slice(0, 4).map((workout) => {
              const color = accentColor(workout.accent);
              const totalSets = workout.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
              return (
                <div
                  key={workout.id}
                  className="group relative overflow-hidden rounded-2.5xl border border-white/[0.06] bg-ink-850 p-4 transition-colors hover:border-white/[0.13]"
                >
                  <span className="absolute inset-y-4 left-0 w-[3px] rounded-r-full" style={{ backgroundColor: color }} />
                  <div className="flex items-start justify-between gap-2 pl-2">
                    <Link to={`/treinos/${workout.id}`} className="min-w-0 flex-1">
                      <h3 className="truncate text-[15px] font-semibold text-white">{workout.name}</h3>
                      <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                        {workout.exercises.length} exercícios · {totalSets} séries
                      </p>
                    </Link>
                    <button
                      type="button"
                      aria-label={`Iniciar ${workout.name}`}
                      onClick={() => {
                        if (active) {
                          toast.show('Finalize o treino atual antes de iniciar outro.', 'error');
                          return;
                        }
                        if (workout.exercises.length === 0) {
                          toast.show('Adicione exercícios a este treino antes de iniciar.', 'error');
                          return;
                        }
                        startSession(workout);
                        toast.show(`Treino iniciado: ${workout.name}`);
                        navigate('/treino');
                      }}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.06] text-neutral-300 transition-colors hover:bg-lime hover:text-ink-950"
                    >
                      <Play size={13} fill="currentColor" />
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1 pl-2">
                    {Array.from(new Set(workout.exercises.map((ex) => ex.muscleGroup).filter(Boolean)))
                      .slice(0, 3)
                      .map((group) => (
                        <Badge key={group} color={color}>
                          {group}
                        </Badge>
                      ))}
                    {workout.exercises.length === 0 ? (
                      <span className="text-[11px] text-neutral-600">Sem exercícios ainda</span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <StartWorkoutDialog open={pickerOpen} onClose={() => setPickerOpen(false)} />

      <Modal
        open={weekWorkoutsOpen}
        onClose={() => setWeekWorkoutsOpen(false)}
        title="Treinos concluídos"
        description={`${weekRangeLabel} · ${weekSessions.length} ${weekSessions.length === 1 ? 'treino nesta semana' : 'treinos nesta semana'}`}
        size="lg"
      >
        {weekSessions.length === 0 ? (
          <div className="rounded-xl border border-white/[0.06] bg-ink-900/60 px-4 py-6 text-center">
            <p className="text-[13px] font-medium text-neutral-300">Nenhum treino concluído nesta semana.</p>
            <p className="mt-1 text-[11px] text-neutral-500">Finalize uma sessão para ela aparecer aqui.</p>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/[0.06] bg-ink-900/60 p-3 text-center">
              <div>
                <p className="text-[9px] uppercase tracking-[0.12em] text-neutral-500">Treinos</p>
                <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-white">{weekSessions.length}</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-[0.12em] text-neutral-500">Séries</p>
                <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-white">
                  {weekSessions.reduce((acc, session) => acc + sessionSets(session), 0)}
                </p>
              </div>
            </div>

            {weekSessions.map((session) => (
              <Link
                key={session.id}
                to={`/historico/${session.id}`}
                onClick={() => setWeekWorkoutsOpen(false)}
                className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-ink-900/50 px-3 py-2.5 transition-colors hover:border-white/[0.12] hover:bg-ink-900"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-lime/10 text-lime">
                  <Dumbbell size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-white">{session.workoutName}</span>
                  <span className="block truncate text-[11px] tabular-nums text-neutral-500">
                    {formatWeekday(session.startedAt)} · {formatShortDate(session.startedAt)} ·{' '}
                    {formatTime(session.startedAt)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[11px] font-semibold tabular-nums text-neutral-300">
                    {sessionSets(session)} {sessionSets(session) === 1 ? 'série' : 'séries'}
                  </span>
                  <span className="block text-[10px] tabular-nums text-neutral-500">
                    {formatInt(sessionVolume(session))} kg
                  </span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-neutral-600" />
              </Link>
            ))}

            <Link
              to="/historico"
              onClick={() => setWeekWorkoutsOpen(false)}
              className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-ink-900/50 px-3 py-2.5 text-[12px] text-neutral-400 transition-colors hover:border-white/[0.12] hover:text-white"
            >
              Ver histórico completo <ChevronRight size={14} />
            </Link>
          </div>
        )}
      </Modal>

      <Modal
        open={weekSetsOpen}
        onClose={() => setWeekSetsOpen(false)}
        title="Séries da semana"
        description={`${weekRangeLabel} · séries efetivas concluídas`}
        size="lg"
      >
        {weekGroups.length === 0 ? (
          <div className="rounded-xl border border-white/[0.06] bg-ink-900/60 px-4 py-6 text-center">
            <p className="text-[13px] font-medium text-neutral-300">Nenhuma série registrada nesta semana.</p>
            <p className="mt-1 text-[11px] text-neutral-500">
              Conclua um treino para ver aqui a divisão por grupo muscular.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/[0.06] bg-ink-900/60 p-3 text-center">
              <div>
                <p className="text-[9px] uppercase tracking-[0.12em] text-neutral-500">Séries</p>
                <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-white">{weekSets}</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-[0.12em] text-neutral-500">Grupos</p>
                <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-white">{weekGroups.length}</p>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-[0.12em] text-neutral-500">Treinos</p>
                <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-white">{weekSessions.length}</p>
              </div>
            </div>

            {weekGroups.map((group) => (
              <div key={group.group} className="rounded-xl border border-white/[0.06] bg-ink-900/50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-white">{group.group}</p>
                  <span className="shrink-0 rounded-full bg-lime/10 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-lime">
                    {group.sets} {group.sets === 1 ? 'série' : 'séries'}
                  </span>
                </div>
                <div className="mt-2 space-y-1">
                  {group.exercises.map((exercise) => (
                    <div
                      key={exercise.name}
                      className="flex items-baseline justify-between gap-2 text-[11px] leading-relaxed"
                    >
                      <span className="min-w-0 truncate text-neutral-300">{exercise.name}</span>
                      <span className="shrink-0 tabular-nums text-neutral-500">
                        {exercise.sets}× · {formatWeight(exercise.topWeight)} × {exercise.topReps}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <Link
              to="/historico"
              className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-ink-900/50 px-3 py-2.5 text-[12px] text-neutral-400 transition-colors hover:border-white/[0.12] hover:text-white"
            >
              Ver treinos no histórico <ChevronRight size={14} />
            </Link>
          </div>
        )}
      </Modal>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  hint,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <div className="flex items-center gap-2 text-neutral-500">
        <span className="text-lime">{icon}</span>
        <span className="text-[11px] font-medium uppercase tracking-[0.08em]">{label}</span>
        {onClick ? <ChevronRight size={13} className="ml-auto text-neutral-600" /> : null}
      </div>
      <p className="mt-2 text-[22px] font-bold leading-none tracking-[-0.03em] text-white sm:text-[26px]">{value}</p>
      <p className="mt-1 text-[11px] text-neutral-600">{hint}</p>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`${label}: ${hint}`}
        className="rounded-2xl border border-white/[0.06] bg-ink-850 p-3.5 text-left transition-colors hover:border-lime/30 hover:bg-ink-800 sm:p-4"
      >
        {content}
      </button>
    );
  }

  return <div className="rounded-2xl border border-white/[0.06] bg-ink-850 p-3.5 sm:p-4">{content}</div>;
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-2 text-center">
      <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500">{label}</p>
      <p className="mt-0.5 text-[13px] font-semibold text-white">{value}</p>
    </div>
  );
}
