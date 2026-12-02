import type { ReactNode } from 'react';
import { BookOpen, Layers, Moon, Network, PenTool, Search, Server, Sun } from 'lucide-react';
import { useAtlasStore } from '../store/useAtlasStore';
import { AccountMenu } from '../components/AccountMenu';

export type AppView = 'guide' | 'studio' | 'draw' | 'servers';

export const VIEW_PATHS: Record<AppView, string> = {
  guide: '/',
  studio: '/dashboard',
  draw: '/draw',
  servers: '/servers',
};

export function viewFromPath(pathname: string): AppView {
  if (pathname.startsWith('/draw')) return 'draw';
  if (pathname.startsWith('/servers')) return 'servers';
  if (pathname.startsWith('/dashboard')) return 'studio';
  return 'guide';
}

const NAV: { view: AppView; label: string; icon: typeof BookOpen }[] = [
  { view: 'guide', label: 'Guide', icon: BookOpen },
  { view: 'studio', label: 'Studio', icon: Network },
  { view: 'draw', label: 'Draw', icon: PenTool },
  { view: 'servers', label: 'Servers', icon: Server },
];

interface AppHeaderProps {
  current: AppView;
  onNavigate: (view: AppView) => void;
  onOpenCompanies: () => void;
  onOpenSaveModal: () => void;
  /** Opens the architecture switcher (⌘K). */
  onSearch?: () => void;
  /** Page-specific context shown after the main navigation (breadcrumb, title). */
  context?: ReactNode;
}

export function AppHeader({
  current,
  onNavigate,
  onOpenCompanies,
  onOpenSaveModal,
  onSearch,
  context,
}: AppHeaderProps) {
  const theme = useAtlasStore((s) => s.theme);
  const toggleTheme = useAtlasStore((s) => s.toggleTheme);
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <header className="app-header">
      <a
        href={VIEW_PATHS.guide}
        className="app-brand"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('guide');
        }}
      >
        <span className="app-brand-mark" aria-hidden="true">
          <Layers size={16} />
        </span>
        <span>Atlas Infra</span>
      </a>

      <nav className="app-nav" aria-label="Main">
        {NAV.map(({ view, label, icon: Icon }) => (
          <a
            key={view}
            href={VIEW_PATHS[view]}
            className="app-nav-link"
            title={label}
            aria-current={current === view ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(view);
            }}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
          </a>
        ))}
      </nav>

      {context && <div className="app-header-context">{context}</div>}

      <div className="app-header-spacer" />

      {onSearch && (
        <button type="button" className="btn btn-outline btn-sm app-search" onClick={onSearch}>
          <Search size={16} aria-hidden="true" />
          <span className="app-search-label">Search or run a command…</span>
          <kbd className="kbd">{isMac ? '⌘' : 'Ctrl'}</kbd>
          <kbd className="kbd">K</kbd>
        </button>
      )}

      <button
        type="button"
        className="btn btn-ghost btn-icon"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
      >
        {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
      </button>

      <AccountMenu onOpenCompanies={onOpenCompanies} onOpenSaveModal={onOpenSaveModal} />
    </header>
  );
}
