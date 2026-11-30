import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../lib/store';
import { useAuth } from '../lib/auth';
import { getAccountMeta, setAccountMeta, accountDatabaseName } from '../lib/accounts';
import { LEGACY_DB_NAME, getMeta, readNamedDatabase, replaceAllData, setMeta } from '../lib/db';
import { Button, Modal } from './ui';

/**
 * Depois do primeiro login numa conta, oferece copiar os dados que já estavam
 * neste dispositivo (modo sem conta). A cópia antiga nunca é apagada.
 */
export function LegacyImportPrompt() {
  const { account } = useAuth();
  const { reload } = useApp();
  const location = useLocation();
  const [summary, setSummary] = useState<{ workouts: number; sessions: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    void (async () => {
      try {
        // Oferece uma única vez por dispositivo (evita copiar dados de uma pessoa
        // para a conta de outra que use o mesmo navegador).
        if (await getAccountMeta<boolean>('legacyPrompted')) return;
        const [legacy, own] = await Promise.all([
          readNamedDatabase(LEGACY_DB_NAME),
          readNamedDatabase(accountDatabaseName(account.id)),
        ]);
        if (cancelled) return;
        const hasLegacy = legacy.workouts.length > 0 || legacy.sessions.length > 0;
        const ownEmpty = own.workouts.length === 0 && own.sessions.length === 0;
        if (hasLegacy && ownEmpty) {
          setSummary({ workouts: legacy.workouts.length, sessions: legacy.sessions.length });
        }
      } catch {
        /* se não der para inspecionar, não atrapalha o uso */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [account]);

  const dismiss = async () => {
    await setAccountMeta('legacyPrompted', true);
    setSummary(null);
  };

  const importNow = async () => {
    if (!account) return;
    setBusy(true);
    setError('');
    try {
      const legacy = await readNamedDatabase(LEGACY_DB_NAME);
      await replaceAllData(legacy.workouts, legacy.sessions);
      if (legacy.settings) {
        const current = await getMeta<typeof legacy.settings>('settings');
        await setMeta('settings', {
          ...legacy.settings,
          name: current?.name?.trim() ? current.name : legacy.settings.name,
        });
      }
      await setAccountMeta('legacyPrompted', true);
      setSummary(null);
      await reload();
    } catch {
      setError('Não foi possível copiar os dados. Tente novamente.');
    } finally {
      setBusy(false);
    }
  };

  // Evita duas telas ao mesmo tempo: o aviso aparece depois do questionário.
  if (location.pathname === '/bem-vindo') return null;

  return (
    <Modal
      open={summary !== null}
      onClose={() => void dismiss()}
      title="Encontramos dados neste dispositivo"
      description="Eles estão no modo sem conta. Você pode copiá-los para esta conta agora."
      size="sm"
      footer={
        <div className="flex flex-col gap-2">
          <Button block onClick={() => void importNow()} loading={busy}>
            Copiar para minha conta
          </Button>
          <Button variant="cancel" block onClick={() => void dismiss()} disabled={busy}>
            Agora não
          </Button>
        </div>
      }
    >
      <div className="space-y-3 text-[13px] text-neutral-300">
        <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-ink-900/60 px-3 py-2">
          <span>Treinos</span>
          <span className="font-semibold text-white">{summary?.workouts ?? 0}</span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-ink-900/60 px-3 py-2">
          <span>Sessões registradas</span>
          <span className="font-semibold text-white">{summary?.sessions ?? 0}</span>
        </div>
        <p className="text-[11px] leading-relaxed text-neutral-500">
          A cópia original continua neste dispositivo. Nada é apagado após a importação.
        </p>
        {error ? <p className="text-[11px] text-red-300">{error}</p> : null}
      </div>
    </Modal>
  );
}
