import { useEffect, useRef } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Dumbbell, RefreshCw } from 'lucide-react';
import { AppProvider, useApp } from './lib/store';
import { AuthProvider, useAuth } from './lib/auth';
import { LEGACY_DB_NAME, selectDatabase } from './lib/db';
import { accountDatabaseName } from './lib/accounts';
import { RestTimerProvider } from './lib/timer';
import { Layout } from './components/Layout';
import { RestTimerDock } from './components/RestTimerDock';
import { LegacyImportPrompt } from './components/LegacyImportPrompt';
import { Button, ToastProvider } from './components/ui';
import AuthScreen from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Workouts from './pages/Workouts';
import WorkoutEditor from './pages/WorkoutEditor';
import WorkoutPlan from './pages/WorkoutPlan';
import ActiveSession from './pages/ActiveSession';
import History from './pages/History';
import HistoryDetail from './pages/HistoryDetail';
import Progress from './pages/Progress';
import SettingsPage from './pages/Settings';
import Onboarding from './pages/Onboarding';
import Profile from './pages/Profile';
import Account from './pages/Account';
import { loadProfile } from './lib/profile';

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AuthGate />
      </ToastProvider>
    </AuthProvider>
  );
}

function AuthGate() {
  const { ready, session } = useAuth();

  if (!ready) return <Splash />;
  if (!session) return <AuthScreen />;

  const accountId = 'accountId' in session ? session.accountId : null;
  const dbName = accountId ? accountDatabaseName(accountId) : LEGACY_DB_NAME;
  selectDatabase(dbName);

  return (
    <AppProvider key={dbName}>
      <RestTimerProvider>
        <Shell />
      </RestTimerProvider>
    </AppProvider>
  );
}

function Shell() {
  const { ready, loadError, reload, settings, updateSettings } = useApp();
  const { account } = useAuth();
  const prefilledName = useRef(false);

  // Usa o nome da conta como nome no app no primeiro acesso desta conta.
  useEffect(() => {
    if (!ready || !account || prefilledName.current) return;
    prefilledName.current = true;
    if (!settings.name.trim()) updateSettings({ name: account.name });
  }, [ready, account, settings.name, updateSettings]);

  if (!ready) return <Splash />;

  if (loadError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-red-500/10 text-red-300">
          <Dumbbell size={24} />
        </span>
        <div>
          <h1 className="text-lg font-semibold text-white">Não foi possível abrir seus dados</h1>
          <p className="mx-auto mt-1 max-w-sm text-[13px] leading-relaxed text-neutral-400">{loadError}</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => void reload()}>
            <RefreshCw size={15} /> Tentar novamente
          </Button>
          <Button variant="secondary" onClick={() => window.location.reload()}>
            Recarregar app
          </Button>
        </div>
        <p className="max-w-xs text-[11px] text-neutral-600">
          O armazenamento local pode estar bloqueado pelo navegador (modo privado). Seus dados anteriores não são
          apagados.
        </p>
      </div>
    );
  }

  return (
    <HashRouter>
      <OnboardingGate />
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/treinos" element={<Workouts />} />
          <Route path="/treinos/:id" element={<WorkoutEditor />} />
          <Route path="/treinos/:id/ver" element={<WorkoutPlan />} />
          <Route path="/treino" element={<ActiveSession />} />
          <Route path="/historico" element={<History />} />
          <Route path="/historico/:id" element={<HistoryDetail />} />
          <Route path="/evolucao" element={<Progress />} />
          <Route path="/config" element={<SettingsPage />} />
          <Route path="/perfil" element={<Profile />} />
          <Route path="/conta" element={<Account />} />
          <Route path="/bem-vindo" element={<Onboarding />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
      <RestTimerDock />
      <LegacyImportPrompt />
    </HashRouter>
  );
}

function OnboardingGate() {
  const { account } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!account) return;
    if (location.pathname === '/bem-vindo') return;
    let cancelled = false;
    void loadProfile().then((profile) => {
      if (!cancelled && !profile.onboardingDone) navigate('/bem-vindo', { replace: true });
    });
    return () => {
      cancelled = true;
    };
    // roda uma vez por conta/dispositivo, não a cada navegação
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id, navigate]);

  return null;
}

function Splash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-ink-950 px-6">
      <img
        src={`${import.meta.env.BASE_URL}brand/logo-full.png`}
        alt="SetTrack"
        width={150}
        height={130}
        className="w-[120px] max-w-full animate-pulse sm:w-[150px]"
      />
      <p className="text-center text-[11px] text-neutral-500">Carregando seus treinos…</p>
    </div>
  );
}
