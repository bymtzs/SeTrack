import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Dumbbell, RefreshCw } from 'lucide-react';
import { AppProvider, useApp } from './lib/store';
import { RestTimerProvider } from './lib/timer';
import { Layout } from './components/Layout';
import { RestTimerDock } from './components/RestTimerDock';
import { Button, ToastProvider } from './components/ui';
import Dashboard from './pages/Dashboard';
import Workouts from './pages/Workouts';
import WorkoutEditor from './pages/WorkoutEditor';
import WorkoutPlan from './pages/WorkoutPlan';
import ActiveSession from './pages/ActiveSession';
import History from './pages/History';
import HistoryDetail from './pages/HistoryDetail';
import Progress from './pages/Progress';
import SettingsPage from './pages/Settings';

export default function App() {
  return (
    <AppProvider>
      <ToastProvider>
        <RestTimerProvider>
          <Shell />
        </RestTimerProvider>
      </ToastProvider>
    </AppProvider>
  );
}

function Shell() {
  const { ready, loadError, reload } = useApp();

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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
      <RestTimerDock />
    </HashRouter>
  );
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
