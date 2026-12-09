import { Clock, Download, Home, ListMusic, Search, Settings } from 'lucide-react';
import type { PageId } from '../../shared/types.ts';

interface NavigationProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  activeDownloadsCount: number;
  playlistsCount: number;
}

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Início', icon: Home },
  { id: 'search', label: 'Pesquisar', icon: Search },
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'downloads', label: 'Downloads', icon: Download },
  { id: 'history', label: 'Histórico', icon: Clock },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export function BrandMark() {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="28" height="28" rx="8" fill="#181F36" />
        <rect x="6.5" y="11" width="3" height="10" rx="1.5" fill="#8B5CF6" />
        <rect x="12.5" y="6" width="3" height="16" rx="1.5" fill="#3B82F6" />
        <rect x="18.5" y="9.5" width="3" height="12.5" rx="1.5" fill="#38BDF8" />
      </svg>
      <span className="font-[Outfit] text-lg font-bold tracking-tight text-slate-50">
        STALO <span className="text-sky-400">MUSIC</span>
      </span>
    </span>
  );
}

export function DesktopSidebar({
  activePage,
  onNavigate,
  activeDownloadsCount,
  playlistsCount,
}: NavigationProps) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-800/80 bg-[#0d111d] md:flex">
      <div className="flex h-16 items-center border-b border-slate-800/70 px-6">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400"
        >
          <BrandMark />
        </button>
      </div>

      <nav aria-label="Navegação principal" className="flex-1 space-y-1 px-3 py-5">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activePage === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-sky-400 ${
                active
                  ? 'bg-violet-600/20 text-slate-50 ring-1 ring-violet-500/35'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className={`h-4 w-4 ${active ? 'text-sky-400' : 'text-slate-400'}`} />
                <span>{label}</span>
              </span>
              {id === 'downloads' && activeDownloadsCount > 0 && (
                <span className="font-mono text-xs font-semibold text-sky-300 tabular-nums">
                  {activeDownloadsCount}
                </span>
              )}
              {id === 'playlists' && playlistsCount > 0 && (
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {playlistsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800/70 px-6 py-4 text-xs leading-relaxed text-slate-400">
        Apenas fontes oficiais autorizadas. Nenhum arquivo protegido por DRM é extraído.
      </div>
    </aside>
  );
}

export function MobileNavigation({
  activePage,
  onNavigate,
  activeDownloadsCount,
}: NavigationProps) {
  return (
    <>
      {/* Compact mobile top bar */}
      <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between border-b border-slate-800/80 bg-[#0d111d]/95 px-4 backdrop-blur-md md:hidden">
        <button type="button" onClick={() => onNavigate('home')}>
          <BrandMark />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('search')}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-violet-600 px-3 text-xs font-medium whitespace-nowrap text-white"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Buscar</span>
        </button>
      </header>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Navegação mobile"
        className="fixed right-0 bottom-0 left-0 z-30 grid h-[62px] grid-cols-6 border-t border-slate-800/90 bg-[#0d111d]/95 backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activePage === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 px-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-sky-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="max-w-full truncate">
                {id === 'settings' ? 'Ajustes' : label}
              </span>
              {id === 'downloads' && activeDownloadsCount > 0 && (
                <span className="absolute top-1.5 right-2 font-mono text-[10px] font-semibold text-sky-300 tabular-nums">
                  {activeDownloadsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
}
