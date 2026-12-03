import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  ChevronRight,
  Database,
  History as HistoryIcon,
  LogIn,
  LogOut,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { fileToAvatar } from '../lib/avatar';
import { useApp } from '../lib/store';
import { LEGACY_DB_NAME, readNamedDatabase } from '../lib/db';
import type { Session, Workout } from '../lib/types';
import { Button, Card, ConfirmDialog, SectionTitle, useToast } from '../components/ui';
import { formatDate } from '../lib/utils';
import {
  experienceLabel,
  goalLabel,
  loadProfile,
  weeklyLabel,
  type ProfileAnswers,
} from '../lib/profile';
import { ProfilePanel } from './Profile';
import { EvolutionCard } from '../components/EvolutionCard';
import { MuscleBalanceCard } from '../components/MuscleBalanceCard';

export default function Account() {
  const { account, signOut, setAvatar } = useAuth();
  const { workouts, sessions, importBackup } = useApp();
  const toast = useToast();
  const [profile, setProfile] = useState<ProfileAnswers | null>(null);
  const [legacyPending, setLegacyPending] = useState<{ workouts: Workout[]; sessions: Session[] } | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void loadProfile().then(setProfile);
  }, []);

  useEffect(() => {
    if (!account) {
      setLegacyPending(null);
      return;
    }
    let cancelled = false;
    void readNamedDatabase(LEGACY_DB_NAME)
      .then((legacy) => {
        if (cancelled) return;
        const workoutIds = new Set(workouts.map((workout) => workout.id));
        const sessionIds = new Set(sessions.map((session) => session.id));
        const pending = {
          workouts: legacy.workouts.filter((workout) => !workoutIds.has(workout.id)),
          sessions: legacy.sessions.filter((session) => !sessionIds.has(session.id)),
        };
        setLegacyPending(pending.workouts.length + pending.sessions.length > 0 ? pending : null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [account, workouts, sessions]);

  const handleAvatarFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setAvatarBusy(true);
    try {
      const dataUrl = await fileToAvatar(file);
      await setAvatar(dataUrl);
      toast.show('Foto de perfil atualizada');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Não foi possível usar esta imagem.', 'error');
    } finally {
      setAvatarBusy(false);
    }
  };

  const clearAvatar = () => {
    setAvatarBusy(true);
    void setAvatar(null)
      .then(() => toast.show('Foto removida', 'info'))
      .catch(() => toast.show('Não foi possível remover a foto.', 'error'))
      .finally(() => setAvatarBusy(false));
  };

  const initials = (account?.name || 'S').trim().charAt(0).toUpperCase();
  const level = experienceLabel(profile?.experience);
  const goal = profile?.primaryGoal ? goalLabel(profile.primaryGoal) : null;
  const frequency = weeklyLabel(profile?.weeklyDays);

  return (
    <div className="animate-fade-up space-y-5 pb-4">
      <header>
        <h1 className="text-[26px] font-bold tracking-[-0.03em] text-white sm:text-[30px]">Conta</h1>
        <p className="mt-1 text-[13px] text-neutral-500">Seus dados de acesso e o que está salvo neste dispositivo.</p>
      </header>

      <Card className="p-4">
        {account ? (
          <>
            <div className="flex items-center gap-3">
              {account.avatar ? (
                <img
                  src={account.avatar}
                  alt={`Foto de perfil de ${account.name}`}
                  className="h-14 w-14 shrink-0 rounded-2xl border border-white/10 object-cover"
                />
              ) : (
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-lime/12 text-[18px] font-bold text-lime">
                  {initials}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-[16px] font-semibold text-white">{account.name}</p>
                <p className="truncate text-[12px] text-neutral-400">{account.email}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => avatarInputRef.current?.click()} loading={avatarBusy}>
                <Camera size={13} /> {account.avatar ? 'Trocar foto' : 'Adicionar foto'}
              </Button>
              {account.avatar ? (
                <Button size="sm" variant="ghost" onClick={clearAvatar} disabled={avatarBusy}>
                  <Trash2 size={13} /> Remover foto
                </Button>
              ) : null}
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                aria-label="Escolher imagem de perfil"
                onChange={(event) => void handleAvatarFile(event)}
              />
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-neutral-600">
              A foto fica salva apenas neste dispositivo, dentro desta conta.
            </p>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              <MiniStat label="Treinos" value={String(workouts.length)} />
              <MiniStat label="Sessões" value={String(sessions.length)} />
              <MiniStat
                label="Séries"
                value={String(
                  sessions.reduce(
                    (acc, session) =>
                      acc + session.exercises.reduce((sum, ex) => sum + ex.sets.filter((s) => s.done).length, 0),
                    0,
                  ),
                )}
              />
            </dl>
            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-neutral-500">
              <ShieldCheck size={13} className="mt-0.5 shrink-0 text-lime" />
              Conta local neste dispositivo, criada em {formatDate(account.createdAt)}. A senha fica apenas como hash no
              seu navegador — nada é enviado para servidores.
            </p>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-neutral-400">
                <UserRound size={20} />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-white">Você está sem conta</p>
                <p className="text-[12px] text-neutral-400">Seus treinos ficam salvos só neste dispositivo.</p>
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-neutral-500">
              Sem conta você usa o app normalmente. Se criar uma conta, seus dados passam a ficar separados de outras
              pessoas que usem o mesmo navegador.
            </p>
            <Button size="sm" className="mt-3" onClick={() => void signOut()}>
              <LogIn size={14} /> Entrar ou criar conta
            </Button>
          </>
        )}
        {level || goal || frequency ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-3">
            {level ? (
              <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-neutral-300">
                {level}
              </span>
            ) : null}
            {goal ? (
              <span className="rounded-full border border-lime/25 bg-lime/10 px-2.5 py-1 text-[10px] font-semibold text-lime">
                {goal}
              </span>
            ) : null}
            {frequency ? (
              <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-neutral-300">
                {frequency}
              </span>
            ) : null}
          </div>
        ) : null}
      </Card>

      <section>
        <SectionTitle
          action={account ? undefined : <span className="text-[10px] text-neutral-600">requer conta</span>}
        >
          Evolução
        </SectionTitle>
        {account ? (
          <div className="space-y-3">
            <EvolutionCard />
            <MuscleBalanceCard />
          </div>
        ) : (
          <Card className="space-y-2 p-4">
            <p className="text-[12px] leading-relaxed text-neutral-300">
              A evolução fica disponível depois de criar uma conta. Os treinos já salvos neste dispositivo continuam
              aqui e podem ser copiados para a conta.
            </p>
            <Button size="sm" onClick={() => void signOut()}>
              <LogIn size={14} /> Criar conta ou entrar
            </Button>
          </Card>
        )}
      </section>

      <section>
        <SectionTitle>Histórico</SectionTitle>
        <Card className="overflow-hidden">
          <Link
            to="/historico"
            className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03]"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-lime/10 text-lime">
              <HistoryIcon size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-white">Sessões concluídas</span>
              <span className="block truncate text-[11px] text-neutral-500">
                {sessions.length} {sessions.length === 1 ? 'sessão' : 'sessões'} · séries, cargas e duração
              </span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-neutral-600" />
          </Link>
        </Card>
      </section>

      <ProfilePanel onSaved={setProfile} />

      {account && legacyPending ? (
        <section>
          <SectionTitle>Dados do modo sem conta</SectionTitle>
          <Card className="space-y-2 p-4">
            <p className="text-[12px] leading-relaxed text-neutral-300">
              Encontramos {legacyPending.workouts.length}{' '}
              {legacyPending.workouts.length === 1 ? 'treino' : 'treinos'} e {legacyPending.sessions.length}{' '}
              {legacyPending.sessions.length === 1 ? 'sessão' : 'sessões'} salvos neste dispositivo que ainda não estão
              nesta conta.
            </p>
            <Button size="sm" variant="secondary" onClick={() => setCopyOpen(true)}>
              <Database size={14} /> Copiar para esta conta
            </Button>
          </Card>
        </section>
      ) : null}

      {account ? (
        <Button
          variant="secondary"
          block
          onClick={() => {
            void signOut().then(() => toast.show('Você saiu da conta', 'info'));
          }}
        >
          <LogOut size={15} /> Sair da conta
        </Button>
      ) : null}

      <p className="text-center text-[11px] leading-relaxed text-neutral-600">
        Para excluir a conta e os dados dela, use Ajustes → Atenção e segurança.
      </p>

      <ConfirmDialog
        open={copyOpen}
        danger={false}
        title="Copiar dados do modo sem conta?"
        message={
          <>
            Serão adicionados a esta conta <strong>{legacyPending?.workouts.length ?? 0} treino(s)</strong> e{' '}
            <strong>{legacyPending?.sessions.length ?? 0} sessão(ões)</strong>. O que já existe nesta conta é mantido, e
            a cópia do modo sem conta continua intacta no dispositivo.
          </>
        }
        confirmLabel="Copiar dados"
        onCancel={() => setCopyOpen(false)}
        onConfirm={() => {
          setCopyOpen(false);
          if (!legacyPending) return;
          void importBackup(
            {
              app: 'settrack',
              version: 1,
              exportedAt: new Date().toISOString(),
              workouts: legacyPending.workouts,
              sessions: legacyPending.sessions,
            },
            'merge',
          )
            .then(() => toast.show('Dados copiados para esta conta'))
            .catch(() => toast.show('Não foi possível copiar os dados.', 'error'));
        }}
      />
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-ink-900/60 px-2 py-2">
      <dt className="text-[9px] uppercase tracking-[0.1em] text-neutral-500">{label}</dt>
      <dd className="mt-0.5 text-[15px] font-semibold tabular-nums text-white">{value}</dd>
    </div>
  );
}
