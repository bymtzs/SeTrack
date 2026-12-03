import { useEffect, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Dumbbell, Home, Settings, Timer, UserRound } from 'lucide-react';
import { useApp } from '../lib/store';

const navItems = [
  { to: '/', label: 'Início', icon: Home, exact: true },
  { to: '/treinos', label: 'Treinos', icon: Dumbbell, exact: false },
  { to: '/treino', label: 'Treino', icon: Timer, exact: true },
  { to: '/conta', label: 'Conta', icon: UserRound, exact: true },
  { to: '/config', label: 'Ajustes', icon: Settings, exact: true },
];

/** Histórico, Evolução e Perfil ficam dentro da aba Conta. */
const ACCOUNT_AREA = ['/conta', '/historico'];

function isAccountArea(pathname: string): boolean {
  return ACCOUNT_AREA.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function Layout({ children }: { children: ReactNode }) {
  const { active } = useApp();
  const location = useLocation();
  const accountArea = isAccountArea(location.pathname);
  const itemActive = (isActive: boolean, to: string) => isActive || (to === '/conta' && accountArea);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-ink-950">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[236px] flex-col border-r border-white/[0.06] bg-ink-950/95 px-4 py-6 lg:flex">
        <Link to="/" className="mb-9 px-2" aria-label="SetTrack — início">
          <img
            src={`${import.meta.env.BASE_URL}brand/logo-mark.png`}
            alt="SetTrack"
            width={67}
            height={58}
            className="h-[58px] w-auto max-w-full"
            fetchPriority="high"
          />
        </Link>

        <nav className="flex flex-1 flex-col gap-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors ${
                  itemActive(isActive, item.to)
                    ? 'bg-white/[0.06] text-white'
                    : 'text-neutral-500 hover:bg-white/[0.03] hover:text-neutral-200'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-lime transition-opacity ${
                      itemActive(isActive, item.to) ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                  <item.icon
                    size={18}
                    strokeWidth={itemActive(isActive, item.to) ? 2.4 : 1.9}
                    className={itemActive(isActive, item.to) ? 'text-lime' : ''}
                  />
                  <span className="flex-1">{item.label}</span>
                  {item.to === '/treino' && active ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse-ring" />
                  ) : null}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {active ? (
          <Link
            to="/treino"
            className="mt-4 rounded-2xl border border-lime/25 bg-lime/[0.07] p-3.5 transition-colors hover:bg-lime/[0.11]"
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-lime/80">Em andamento</p>
            <p className="mt-1 truncate text-[13px] font-semibold text-white">{active.workoutName}</p>
            <p className="mt-0.5 text-[11px] text-neutral-400">Toque para continuar</p>
          </Link>
        ) : (
          <p className="mt-4 px-3 text-[11px] leading-relaxed text-neutral-600">
            Seus dados ficam salvos neste dispositivo.
          </p>
        )}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.05] bg-ink-950/85 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Link to="/" aria-label="SetTrack — início">
          <img
            src={`${import.meta.env.BASE_URL}brand/logo-mark.png`}
            alt="SetTrack"
            width={46}
            height={40}
            className="h-10 w-auto"
            fetchPriority="high"
          />
        </Link>
        {active ? (
          <Link
            to="/treino"
            className="flex items-center gap-1.5 rounded-full border border-lime/30 bg-lime/10 px-3 py-1.5 text-[11px] font-semibold text-lime"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-lime animate-pulse-ring" />
            Treino ativo
          </Link>
        ) : (
          <Link to="/config" aria-label="Configurações" className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.05] text-neutral-400">
            <Settings size={17} />
          </Link>
        )}
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pb-[168px] pt-5 sm:px-6 lg:pb-24 lg:pl-[268px] lg:pr-8">
        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.07] bg-ink-900/95 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-lg items-stretch justify-between px-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              className={({ isActive }) =>
                `relative flex flex-1 flex-col items-center gap-1 pb-2 pt-2.5 text-[9px] font-medium transition-colors sm:text-[10px] ${
                  itemActive(isActive, item.to) ? 'text-lime' : 'text-neutral-500'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative">
                    <item.icon size={18} strokeWidth={itemActive(isActive, item.to) ? 2.4 : 1.8} />
                    {item.to === '/treino' && active ? (
                      <span className="absolute -right-1 -top-0.5 h-1.5 w-1.5 rounded-full bg-lime animate-pulse-ring" />
                    ) : null}
                  </span>
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
