import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, UserRound, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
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
  type ProfileAnswers,
} from '../lib/profile';

export default function Profile() {
  const { account } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState<ProfileAnswers | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    void loadProfile().then(setProfile);
  }, []);

  if (!profile) {
    return <p className="py-10 text-center text-[12px] text-neutral-500">Carregando…</p>;
  }

  if (editing) {
    return (
      <div className="animate-fade-up space-y-4 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[24px] font-bold tracking-[-0.03em] text-white">Editar respostas</h1>
            <p className="mt-1 text-[12px] text-neutral-500">Mudar aqui não apaga seu histórico de treinos.</p>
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
            toast.show('Perfil atualizado');
          }}
        />
      </div>
    );
  }

  const secondary = profile.secondaryGoals.length
    ? profile.secondaryGoals.map(goalLabel).join(', ')
    : 'Não informado';
  const metrics = profile.trackingMetrics.length
    ? profile.trackingMetrics.map(metricLabel).join(', ')
    : 'Não informado';

  return (
    <div className="animate-fade-up space-y-5 pb-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-lime">Meu perfil</p>
          <h1 className="mt-0.5 truncate text-[24px] font-bold tracking-[-0.03em] text-white">
            {account?.name || 'Sem conta'}
          </h1>
          <p className="mt-0.5 truncate text-[12px] text-neutral-400">
            {account?.email ?? 'Você está usando sem conta'}
          </p>
        </div>
        <Button size="sm" onClick={() => setEditing(true)}>
          <Pencil size={14} /> Editar
        </Button>
      </header>

      <section>
        <SectionTitle>Perfil de treinamento</SectionTitle>
        <Card className="divide-y divide-white/[0.05] p-4">
          <Row label="Nível de experiência" value={experienceLabel(profile.experience)} />
          <Row label="Tempo de prática" value={practiceLabel(profile.practiceTime)} />
          <Row label="Frequência pretendida" value={weeklyLabel(profile.weeklyDays)} />
        </Card>
      </section>

      <section>
        <SectionTitle>Objetivos</SectionTitle>
        <Card className="divide-y divide-white/[0.05] p-4">
          <Row
            label="Objetivo principal"
            value={profile.primaryGoal ? goalLabel(profile.primaryGoal) : null}
          />
          <Row label="Objetivos secundários" value={secondary} />
          <Row label="Acompanhar evolução por" value={metrics} />
        </Card>
      </section>

      <section>
        <SectionTitle>Preferências</SectionTitle>
        <Card className="divide-y divide-white/[0.05] p-4">
          <Row label="Onde treina" value={placeLabel(profile.place)} />
          <Row label="Tipo de treino mais frequente" value={trainingTypeLabel(profile.trainingType)} />
          <Row label="Observações" value={profile.notes.trim() || null} stacked />
        </Card>
      </section>

      <Card className="flex items-start gap-3 p-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-lime/12 text-lime">
          <UserRound size={16} />
        </span>
        <div className="min-w-0 text-[12px] leading-relaxed text-neutral-400">
          <p>
            As respostas ficam nesta conta, neste dispositivo, e servem só para personalizar o que você vê no app.
            Elas não geram treino automático.
          </p>
          <Link to="/config" className="mt-2 inline-block text-[12px] font-medium text-lime hover:underline">
            Ir para ajustes da conta
          </Link>
        </div>
      </Card>
    </div>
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
      <span className="text-[12px] text-neutral-500">{label}</span>
      <span
        className={`min-w-0 text-[13px] leading-snug ${
          value ? 'text-neutral-200' : 'text-neutral-600'
        } ${stacked ? '' : 'shrink-0 text-right'}`}
      >
        {value ?? 'Não informado'}
      </span>
    </div>
  );
}
