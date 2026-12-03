import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Database,
  Download,
  HardDrive,
  Info,
  LogIn,
  RotateCcw,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { useApp } from '../lib/store';
import { useAuth } from '../lib/auth';
import { useRestTimer } from '../lib/timer';
import { storageUsage } from '../lib/db';
import type { BackupFile, Exercise, Session, Workout } from '../lib/types';
import { formatDate, formatInt } from '../lib/utils';
import { playChime } from '../lib/sound';
import {
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  Modal,
  SectionTitle,
  Switch,
  useToast,
} from '../components/ui';
import { RestTimeField } from '../components/WheelPicker';

function validateBackup(raw: unknown): BackupFile {
  if (!raw || typeof raw !== 'object') throw new Error('O arquivo não contém um objeto JSON válido.');
  const data = raw as Partial<BackupFile>;
  // Aceita backups antigos (identificador 'fittrack') e os novos ('settrack').
  const appId = data.app as string | undefined;
  if (appId !== 'fittrack' && appId !== 'settrack') {
    throw new Error('Este arquivo não é um backup do SetTrack.');
  }
  if (!Array.isArray(data.workouts) || !Array.isArray(data.sessions)) {
    throw new Error('O backup está incompleto: treinos ou sessões ausentes.');
  }
  const validWorkout = (value: unknown): value is Workout => {
    const w = value as Workout;
    return Boolean(w && typeof w.id === 'string' && typeof w.name === 'string' && Array.isArray(w.exercises));
  };
  const validSession = (value: unknown): value is Session => {
    const s = value as Session;
    return Boolean(
      s &&
        typeof s.id === 'string' &&
        typeof s.workoutName === 'string' &&
        typeof s.startedAt === 'number' &&
        Array.isArray(s.exercises),
    );
  };
  if (!data.workouts.every(validWorkout)) throw new Error('Há treinos inválidos no arquivo de backup.');
  if (!data.sessions.every(validSession)) throw new Error('Há sessões inválidas no arquivo de backup.');

  return {
    app: 'settrack',
    version: typeof data.version === 'number' ? data.version : 1,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : new Date().toISOString(),
    workouts: data.workouts.map((workout) => ({
      ...workout,
      exercises: workout.exercises.map((exercise: Exercise) => ({
        ...exercise,
        sets: Array.isArray(exercise.sets) ? exercise.sets : [],
      })),
    })),
    sessions: data.sessions,
    settings: data.settings,
  };
}

export default function SettingsPage() {
  const {
    workouts,
    sessions,
    settings,
    updateSettings,
    exportBackup,
    importBackup,
    resetEverything,
  } = useApp();
  const { account, signOut, removeAccount } = useAuth();
  const rest = useRestTimer();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupFile | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [usage, setUsage] = useState<{ usage: number; quota: number } | null>(null);
  const [importError, setImportError] = useState('');

  useEffect(() => {
    void storageUsage().then(setUsage);
  }, [workouts.length, sessions.length]);

  const handleExport = () => {
    const backup = exportBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const date = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `settrack-backup-${date}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.show('Backup exportado');
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImportError('');
    try {
      const text = await file.text();
      const backup = validateBackup(JSON.parse(text));
      setPendingBackup(backup);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível ler o arquivo.';
      setImportError(message);
      toast.show(message, 'error');
    }
  };

  const runImport = async (mode: 'replace' | 'merge') => {
    if (!pendingBackup) return;
    try {
      await importBackup(pendingBackup, mode);
      toast.show(mode === 'replace' ? 'Backup restaurado' : 'Backup mesclado');
      setPendingBackup(null);
    } catch {
      toast.show('Falha ao importar o backup.', 'error');
    }
  };

  const usageMb = usage ? usage.usage / (1024 * 1024) : 0;
  const quotaMb = usage ? usage.quota / (1024 * 1024) : 0;
  const usagePct = usage && quotaMb > 0 ? Math.min(100, (usageMb / quotaMb) * 100) : 0;

  return (
    <div className="animate-fade-up space-y-6 pb-4">
      <header>
        <h1 className="text-[26px] font-bold tracking-[-0.03em] text-white sm:text-[30px]">Configurações</h1>
        <p className="mt-1 text-[13px] text-neutral-500">Preferências do app e gerenciamento dos seus dados.</p>
      </header>

      <section>
        <SectionTitle>Perfil</SectionTitle>
        <Card className="space-y-4 p-4">
          <Field label="Seu nome" hint="Usado na saudação do painel. Opcional.">
            <Input
              value={settings.name}
              onChange={(event) => updateSettings({ name: event.target.value })}
              placeholder="Como quer ser chamado"
              maxLength={40}
            />
          </Field>
        </Card>
      </section>

      <section>
        <SectionTitle>Treino</SectionTitle>
        <Card className="divide-y divide-white/[0.05] p-4">
          <div className="pb-4">
            <Field label="Descanso padrão" hint="Sugestão inicial para novos exercícios.">
              <RestTimeField
                value={settings.defaultRestSec}
                onChange={(value) => updateSettings({ defaultRestSec: value })}
                label="Descanso padrão"
              />
            </Field>
          </div>
          <div className="py-3">
            <Switch
              checked={settings.sound}
              onChange={(value) => {
                updateSettings({ sound: value });
                if (value) playChime();
              }}
              label="Aviso sonoro ao fim do descanso"
              description="Um sinal curto toca quando o cronômetro chega a zero."
            />
          </div>
          <div className="py-3">
            <Switch
              checked={settings.vibration}
              onChange={(value) => updateSettings({ vibration: value })}
              label="Vibrar ao fim do descanso"
              description="Disponível em aparelhos compatíveis."
            />
          </div>
          <div className="pt-3">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                playChime();
                toast.show('Som de teste');
              }}
            >
              <Volume2 size={14} /> Testar aviso
            </Button>
          </div>
        </Card>
      </section>

      <section>
        <SectionTitle>Backup e dados</SectionTitle>
        <Card className="space-y-4 p-4">
          <div className="grid grid-cols-3 gap-2">
            <DataStat label="Treinos" value={String(workouts.length)} />
            <DataStat label="Sessões" value={String(sessions.length)} />
            <DataStat
              label="Séries"
              value={formatInt(
                sessions.reduce(
                  (acc, session) =>
                    acc + session.exercises.reduce((sum, ex) => sum + ex.sets.filter((s) => s.done).length, 0),
                  0,
                ),
              )}
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="secondary" block onClick={handleExport}>
              <Download size={15} /> Exportar backup (JSON)
            </Button>
            <Button variant="secondary" block onClick={() => fileInput.current?.click()}>
              <Upload size={15} /> Importar backup
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => void handleFile(event)}
            />
          </div>
          {importError ? (
            <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-[12px] text-red-300">
              {importError}
            </p>
          ) : null}

          <div className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-3">
            <div className="flex items-center justify-between text-[11px] text-neutral-400">
              <span className="flex items-center gap-1.5">
                <HardDrive size={12} /> Uso do armazenamento local
              </span>
              <span className="tabular-nums">
                {usage ? `${usageMb.toFixed(2)} MB` : 'calculando…'}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
              <div className="h-full rounded-full bg-lime/70" style={{ width: `${Math.max(2, usagePct)}%` }} />
            </div>
            <p className="mt-1.5 text-[10px] text-neutral-600">
              Seus dados ficam apenas neste navegador, dentro desta conta. Nenhum servidor recebe informações.
            </p>
          </div>
        </Card>
      </section>

      <section>
        <SectionTitle>Atenção e segurança</SectionTitle>
        <Card className="space-y-4 border-amber-400/15 p-4">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-400/12 text-amber-300">
              <AlertTriangle size={17} />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-white">
                {account ? 'Sua conta e seus dados ficam só neste dispositivo' : 'Seus dados ficam só neste dispositivo'}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">
                Limpar os dados do navegador apaga tudo, inclusive a conta. Exporte um backup antes de qualquer ação
                abaixo — não há como desfazer.
              </p>
            </div>
          </div>

          {account ? (
            <div className="space-y-2 rounded-xl border border-red-500/25 bg-red-500/[0.05] p-3">
              <p className="text-[12px] font-semibold text-red-200">Excluir conta</p>
              <p className="text-[11px] leading-relaxed text-neutral-400">
                Remove a conta <strong className="text-neutral-200">{account.email}</strong> e todos os treinos,
                sessões, preferências e respostas do perfil dela.
              </p>
              <Button variant="danger" size="sm" onClick={() => setConfirmDeleteAccount(true)}>
                <Trash2 size={14} /> Excluir conta
              </Button>
            </div>
          ) : (
            <div className="space-y-2 rounded-xl border border-white/[0.06] bg-ink-900/60 p-3">
              <p className="text-[12px] font-semibold text-white">Você está sem conta</p>
              <p className="text-[11px] leading-relaxed text-neutral-400">
                Crie uma conta para separar seus treinos de outras pessoas que usem este navegador.
              </p>
              <Button variant="secondary" size="sm" onClick={() => void signOut()}>
                <LogIn size={14} /> Entrar ou criar conta
              </Button>
            </div>
          )}

          <div className="space-y-2 rounded-xl border border-white/[0.06] bg-ink-900/60 p-3">
            <p className="text-[12px] font-semibold text-white">Apagar todos os dados</p>
            <p className="text-[11px] leading-relaxed text-neutral-400">
              Remove treinos, sessões, preferências e respostas do perfil{' '}
              {account ? 'desta conta' : 'deste dispositivo'}, mantendo a conta criada.
            </p>
            <Button variant="danger" size="sm" onClick={() => setConfirmReset(true)}>
              <RotateCcw size={14} /> Apagar todos os dados
            </Button>
          </div>
        </Card>
      </section>

      <section>
        <SectionTitle>Sobre</SectionTitle>
        <Card className="space-y-3 p-4 text-[12px] leading-relaxed text-neutral-400">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-lime text-ink-950">
              <Database size={15} />
            </span>
            <div>
              <p className="text-[13px] font-semibold text-white">SetTrack 1.0</p>
              <p className="text-[11px] text-neutral-500">Funciona offline · instalável na tela inicial</p>
            </div>
          </div>
          <p className="flex items-start gap-1.5">
            <Info size={13} className="mt-0.5 shrink-0 text-neutral-500" />
            Para instalar, use o menu do navegador → “Instalar aplicativo” (ou “Adicionar à tela de início” no
            celular). O app abre em tela cheia e continua funcionando sem internet.
          </p>
          <p className="text-[10px] text-neutral-600">
            Última exportação sugerida regularmente. Dados salvos em IndexedDB.
          </p>
        </Card>
      </section>

      <Modal
        open={pendingBackup !== null}
        onClose={() => setPendingBackup(null)}
        title="Importar backup"
        description="Escolha como combinar o backup com os dados atuais."
        footer={
          <div className="flex flex-col gap-2">
            <Button block onClick={() => void runImport('merge')}>
              <Check size={15} /> Mesclar com dados atuais
            </Button>
            <Button variant="danger" block onClick={() => void runImport('replace')}>
              Substituir todos os dados
            </Button>
          </div>
        }
      >
        {pendingBackup ? (
          <div className="space-y-2 text-[13px] text-neutral-300">
            <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-ink-900/60 px-3 py-2">
              <span>Treinos no arquivo</span>
              <span className="font-semibold text-white">{pendingBackup.workouts.length}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-ink-900/60 px-3 py-2">
              <span>Sessões no arquivo</span>
              <span className="font-semibold text-white">{pendingBackup.sessions.length}</span>
            </div>
            <p className="pt-1 text-[11px] text-neutral-500">
              Exportado em{' '}
              {pendingBackup.exportedAt ? formatDate(new Date(pendingBackup.exportedAt).getTime()) : 'data desconhecida'}.
              Mesclar mantém o que já existe e adiciona apenas registros novos.
            </p>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={confirmDeleteAccount}
        title="Excluir esta conta?"
        message={
          <>
            A conta <strong>{account?.email}</strong> e todos os treinos, sessões e preferências dela serão removidos
            deste dispositivo. Esta ação não pode ser desfeita — exporte um backup antes.
          </>
        }
        confirmLabel="Excluir conta"
        onCancel={() => setConfirmDeleteAccount(false)}
        onConfirm={() => {
          setConfirmDeleteAccount(false);
          void removeAccount()
            .then(() => toast.show('Conta excluída', 'info'))
            .catch(() => toast.show('Não foi possível excluir a conta.', 'error'));
        }}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Apagar todos os dados?"
        message="Treinos, exercícios, histórico, preferências e respostas do perfil serão removidos deste dispositivo. Esta ação não pode ser desfeita."
        confirmLabel="Apagar tudo"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          rest.dismiss();
          void resetEverything().then(() => toast.show('Dados apagados', 'info'));
        }}
      />
    </div>
  );
}

function DataStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-ink-900/60 px-2 py-2 text-center">
      <p className="text-[16px] font-semibold tabular-nums text-white">{value}</p>
      <p className="text-[10px] uppercase tracking-[0.08em] text-neutral-500">{label}</p>
    </div>
  );
}
