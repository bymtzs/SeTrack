import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ChevronRight, Dumbbell, History as HistoryIcon, Trash2 } from 'lucide-react';
import { useApp } from '../lib/store';
import type { Session } from '../lib/types';
import {
  finishedSessions,
  sessionDuration,
  sessionSets,
  sessionVolume,
  totalTrainingTime,
} from '../lib/stats';
import { formatDuration, formatInt, formatMonth, formatShortDate, formatTime } from '../lib/utils';
import { Button, Card, ConfirmDialog, EmptyState, Select, useToast } from '../components/ui';

export default function History() {
  const { sessions, deleteSession } = useApp();
  const toast = useToast();
  const [filter, setFilter] = useState('all');
  const [toDelete, setToDelete] = useState<Session | null>(null);

  const history = useMemo(() => finishedSessions(sessions), [sessions]);
  const workoutNames = useMemo(
    () => Array.from(new Set(history.map((s) => s.workoutName))).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [history],
  );
  const filtered = filter === 'all' ? history : history.filter((s) => s.workoutName === filter);
  const totalTime = totalTrainingTime(sessions);

  const grouped = useMemo(() => {
    const groups: { key: string; items: Session[] }[] = [];
    for (const session of filtered) {
      const key = formatMonth(session.startedAt);
      const last = groups[groups.length - 1];
      if (last && last.key === key) last.items.push(session);
      else groups.push({ key, items: [session] });
    }
    return groups;
  }, [filtered]);

  if (history.length === 0) {
    return (
      <div className="animate-fade-up space-y-4">
        <header>
          <h1 className="text-[26px] font-bold tracking-[-0.03em] text-white sm:text-[30px]">Histórico</h1>
          <p className="mt-1 text-[13px] text-neutral-500">Sessões concluídas aparecem aqui.</p>
        </header>
        <EmptyState
          icon={<HistoryIcon size={26} />}
          title="Nenhum treino concluído"
          description="Ao finalizar uma sessão, você poderá revisar cada série, carga e duração aqui — e comparar com as anteriores."
          action={
            <Link to="/treino">
              <Button>
                <Dumbbell size={16} /> Ir para o treino
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="animate-fade-up space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.03em] text-white sm:text-[30px]">Histórico</h1>
          <p className="mt-1 text-[13px] text-neutral-500">
            {history.length} {history.length === 1 ? 'sessão' : 'sessões'} · {formatDuration(totalTime)} treinados
          </p>
        </div>
        {workoutNames.length > 1 ? (
          <div className="w-full sm:w-56">
            <Select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filtrar por treino">
              <option value="all">Todos os treinos</option>
              {workoutNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
      </header>

      {grouped.length === 0 ? (
        <Card className="p-6 text-center text-sm text-neutral-400">Nenhuma sessão para este filtro.</Card>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <section key={group.key}>
              <h2 className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
                {group.key}
              </h2>
              <div className="space-y-2">
                {group.items.map((session) => {
                  const date = new Date(session.startedAt);
                  return (
                    <Card key={session.id} className="group overflow-hidden transition-colors hover:border-white/[0.14]">
                      <div className="flex items-stretch">
                        <Link to={`/historico/${session.id}`} className="flex min-w-0 flex-1 items-center gap-3 p-3.5">
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/[0.07] bg-ink-900">
                            <span className="text-[15px] font-bold leading-none text-white">{String(date.getDate()).padStart(2, '0')}</span>
                            <span className="mt-0.5 text-[9px] uppercase tracking-wider text-neutral-500">
                              {new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(date).replace('.', '')}
                            </span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] font-semibold text-white">{session.workoutName}</span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-neutral-500">
                              <span className="flex items-center gap-1">
                                <CalendarDays size={11} /> {formatTime(session.startedAt)}
                              </span>
                              <span>·</span>
                              <span>{formatDuration(sessionDuration(session))}</span>
                              <span>·</span>
                              <span>{sessionSets(session)} séries</span>
                              <span>·</span>
                              <span>{formatInt(sessionVolume(session))} kg</span>
                            </span>
                            <span className="mt-1 block truncate text-[10px] text-neutral-600">
                              {formatShortDate(session.startedAt)} · {session.exercises.length} exercícios
                            </span>
                          </span>
                          <ChevronRight size={17} className="shrink-0 text-neutral-600 group-hover:text-lime" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setToDelete(session)}
                          aria-label={`Excluir sessão de ${session.workoutName}`}
                          className="w-10 shrink-0 border-l border-red-500/20 bg-red-500/[0.07] text-red-300/80 transition-colors hover:bg-red-500/20 hover:text-red-200"
                        >
                          <Trash2 size={14} className="mx-auto" />
                        </button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Excluir sessão?"
        message={
          <>
            A sessão <strong>{toDelete?.workoutName}</strong> de {toDelete ? formatShortDate(toDelete.startedAt) : ''} será
            removida do histórico. Esta ação não pode ser desfeita.
          </>
        }
        confirmLabel="Excluir"
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) {
            void deleteSession(toDelete.id);
            toast.show('Sessão excluída');
          }
          setToDelete(null);
        }}
      />
    </div>
  );
}
