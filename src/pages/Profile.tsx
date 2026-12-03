import { useEffect, useState, type ReactNode } from 'react';
import {
  CalendarDays,
  ChevronDown,
  Layers,
  Pencil,
  Repeat,
  Target,
  Timer,
  Trophy,
  UserRound,
  X,
} from 'lucide-react';
import { useApp } from '../lib/store';
import {
  finishedSessions,
  personalRecords,
  sessionVolume,
  sessionsThisWeek,
  totalTrainingTime,
} from '../lib/stats';
import { goalLabel as weeklyGoalLabel, weeklyGoal, weeklyGoalProgress } from '../lib/goal';
import { formatDuration, formatInt, formatWeight } from '../lib/utils';
import { Questionnaire } from '../components/Questionnaire';
import { Button, Card, SectionTitle, useToast } from '../components/ui';
import {
  goalLabel,
  loadProfile,
  metricLabel,
  practiceLabel,
  placeLabel,
  saveProfile,
  trainingTypeLabel,
  weeklyLabel,
  experienceLabel,
  type MetricKey,
  type ProfileAnswers,
} from '../lib/profile';

/** Rótulo curto para os cartões do perfil (o rótulo completo fica no questionário). */
const METRIC_SHORT: Record<MetricKey, string> = {
  load: 'Carga',
  reps: 'Repetições',
  consistency: 'Consistência',
  volume: 'Volume',
  conditioning: 'Condicionamento',
  goals: 'Objetivos',
};

/**
 * Respostas do questionário exibidas dentro da aba Conta — o perfil é a própria
 * conta, não uma tela separada. Inclui o editor do questionário no lugar.
 */
export function ProfilePanel({ onSaved }: { onSaved?: (answers: ProfileAnswers) => void }) {
  const { sessions } = useApp();
  const toast = useToast();
  const [profile, setProfile] = useState<ProfileAnswers | null>(null);
  const [editing, setEditing] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    void loadProfile().then(setProfile);
  }, []);

  if (!profile) {
    return <p className="py-6 text-center text-[12px] text-neutral-500">Carregando perfil…</p>;
  }

  if (editing) {
    return (
      <section className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold tracking-[-0.02em] text-white">Editar respostas</h2>
            <p className="mt-0.5 text-[11px] text-neutral-500">Mudar aqui não apaga seu histórico de treinos.</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>
            <X size={14} /> Fechar
          </Button>
        </div>
        <Questionnaire
          initial={profile}
          submitLabel="Salvar"
          onSave={async (answers) => {
            const saved = await saveProfile(answers);
            setProfile(saved);
            setEditing(false);
            onSaved?.(saved);
            toast.show('Perfil atualizado');
          }}
        />
      </section>
    );
  }

  const history = finishedSessions(sessions);
  const records = personalRecords(sessions);
  const weekCount = sessionsThisWeek(sessions);
  const totalVolume = history.reduce((acc, session) => acc + sessionVolume(session), 0);
  const totalReps = history.reduce(
    (acc, session) =>
      acc +
      session.exercises.reduce(
        (sum, exercise) =>
          sum + exercise.sets.reduce((value, set) => (set.done ? value + set.reps : value), 0),
        0,
      ),
    0,
  );
  const totalTime = totalTrainingTime(sessions);
  const bestLoad = records[0]?.weight ?? 0;
  const goal = weeklyGoal(profile.weeklyDays);
  const goalProgress = goal ? weeklyGoalProgress(sessions, goal) : null;
  const goalValue = goalProgress
    ? `${goalProgress.done} de ${weeklyGoalLabel(goalProgress.goal)} treinos${goalProgress.met ? ' · meta batida' : ''}${
        goalProgress.streak > 1 ? ` · ${goalProgress.streak} semanas seguidas` : ''
      }`
    : null;

  const metricDetails: Record<
    MetricKey,
    { icon: ReactNode; value: string; hint: string; compact?: boolean }
  > = {
    load: {
      icon: <Trophy size={13} />,
      value: bestLoad > 0 ? formatWeight(bestLoad) : '—',
      hint:
        records.length > 0
          ? `${records.length} ${records.length === 1 ? 'recorde' : 'recordes'} registrados`
          : 'sem cargas registradas',
    },
    reps: {
      icon: <Repeat size={13} />,
      value: formatInt(totalReps),
      hint: 'repetições registradas',
    },
    consistency: {
      icon: <CalendarDays size={13} />,
      value: String(weekCount),
      hint: `nesta semana · ${history.length} no total`,
    },
    volume: {
      icon: <Layers size={13} />,
      value: totalVolume >= 1000 ? `${formatInt(totalVolume / 1000)} t` : `${formatInt(totalVolume)} kg`,
      hint: 'volume total levantado',
    },
    conditioning: {
      icon: <Timer size={13} />,
      value: formatDuration(totalTime),
      hint: 'tempo total de treino',
    },
    goals: {
      icon: <Target size={13} />,
      value: profile.primaryGoal ? goalLabel(profile.primaryGoal) : '—',
      hint: `${history.length} ${history.length === 1 ? 'treino concluído' : 'treinos concluídos'}`,
      compact: true,
    },
  };

  const secondary = profile.secondaryGoals.length
    ? profile.secondaryGoals.map(goalLabel).join(', ')
    : 'Não informado';
  const metrics = profile.trackingMetrics.length
    ? profile.trackingMetrics.map(metricLabel).join(', ')
    : 'Não informado';

  return (
    <>
      <section>
        <SectionTitle
          action={
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="text-[11px] font-medium text-lime hover:underline"
            >
              Editar respostas
            </button>
          }
        >
          O que você quer acompanhar
        </SectionTitle>
        {profile.trackingMetrics.length === 0 ? (
          <Card className="flex flex-col items-start gap-2 p-4">
            <p className="text-[12px] leading-relaxed text-neutral-400">
              Escolha no questionário o que você mais quer acompanhar e os seus números aparecem aqui.
            </p>
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
              <Pencil size={13} /> Responder ao questionário
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {profile.trackingMetrics.map((key) => {
              const detail = metricDetails[key];
              return (
                <div key={key} className="rounded-2xl border border-white/[0.06] bg-ink-850 p-3">
                  <span className="flex items-center gap-1.5">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-lime/10 text-lime">
                      {detail.icon}
                    </span>
                    <span className="truncate text-[10px] font-semibold uppercase tracking-[0.06em] text-neutral-500">
                      {METRIC_SHORT[key]}
                    </span>
                  </span>
                  <span
                    className={`mt-2 block font-semibold tabular-nums text-white ${
                      detail.compact ? 'text-[13px] leading-snug' : 'text-[17px]'
                    }`}
                  >
                    {detail.value}
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-snug text-neutral-600">{detail.hint}</span>
                </div>
              );
            })}
          </div>
        )}
        <p className="mt-1.5 px-1 text-[10px] text-neutral-600">
          Cartões escolhidos nas respostas do questionário.
        </p>
      </section>

      <section>
        <SectionTitle>Perfil</SectionTitle>
        <Card className="p-4">
          <Row
            label="Objetivo principal"
            value={profile.primaryGoal ? goalLabel(profile.primaryGoal) : null}
          />

          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            aria-expanded={showAll}
            className="mt-1 flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-[11px] font-medium text-neutral-400 transition-colors hover:border-white/15 hover:text-white"
          >
            {showAll ? 'Ocultar todas as respostas' : 'Ver todas as respostas'}
            <ChevronDown
              size={14}
              className={`shrink-0 transition-transform ${showAll ? 'rotate-180' : ''}`}
            />
          </button>

          {showAll ? (
            <div className="mt-3 space-y-3">
              <div>
                <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-neutral-600">
                  Treinamento
                </p>
                <div className="divide-y divide-white/[0.05]">
                  <Row label="Nível de experiência" value={experienceLabel(profile.experience)} />
                  <Row label="Tempo de prática" value={practiceLabel(profile.practiceTime)} />
                  <Row label="Frequência pretendida" value={weeklyLabel(profile.weeklyDays)} />
                  <Row label="Meta desta semana" value={goalValue} />
                </div>
              </div>
              <div>
                <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-neutral-600">
                  Objetivos
                </p>
                <div className="divide-y divide-white/[0.05]">
                  <Row label="Objetivos secundários" value={secondary} />
                  <Row label="Acompanhar evolução por" value={metrics} />
                </div>
              </div>
              <div>
                <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-neutral-600">
                  Preferências
                </p>
                <div className="divide-y divide-white/[0.05]">
                  <Row label="Onde treina" value={placeLabel(profile.place)} />
                  <Row label="Tipo de treino mais frequente" value={trainingTypeLabel(profile.trainingType)} />
                  <Row label="Observações" value={profile.notes.trim() || null} stacked />
                </div>
              </div>
            </div>
          ) : null}
        </Card>
      </section>

      <Card className="flex items-start gap-3 p-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-lime/12 text-lime">
          <UserRound size={16} />
        </span>
        <p className="min-w-0 text-[12px] leading-relaxed text-neutral-400">
          As respostas ficam nesta conta, neste dispositivo, e servem só para personalizar o que você vê no app. Elas
          não geram treino automático.
        </p>
      </Card>
    </>
  );
}

function Row({
  label,
  value,
  stacked = false,
}: {
  label: string;
  value: string | null;
  stacked?: boolean;
}) {
  return (
    <div className={`flex gap-3 py-2.5 first:pt-0 last:pb-0 ${stacked ? 'flex-col' : 'items-start justify-between'}`}>
      <span className="shrink-0 text-[12px] text-neutral-500">{label}</span>
      <span
        className={`min-w-0 break-words text-[13px] leading-snug ${
          value ? 'text-neutral-200' : 'text-neutral-600'
        } ${stacked ? '' : 'text-right'}`}
      >
        {value ?? 'Não informado'}
      </span>
    </div>
  );
}
