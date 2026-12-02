import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ReactFlowProvider } from '@xyflow/react';
import { toYaml } from '@atlas/shared';
import {
  isDraftBackedState,
  selectActiveCloud,
  useAtlasStore,
} from './store/useAtlasStore';
import { useArchitecture } from './store/useArchitecture';
import { useDraftSync } from './store/useDraftSync';
import { cloudShareUrl, shareUrl } from './store/draftActions';
import { Canvas } from './components/Canvas';
import { CompanyDrawer } from './components/CompanyDrawer';
import { DetailCard } from './components/DetailCard';
import { SaveArchitectureModal } from './components/SaveArchitectureModal';
import { WorkbenchSidebar } from './components/WorkbenchSidebar';
import { AtlasExperience } from './atlas/AtlasExperience';

// CodeMirror is only loaded once someone toggles the YAML drawer in build mode.
const EditorPanel = lazy(() => import('./editor/EditorPanel'));
const DrawPage = lazy(() => import('./features/draw/DrawPage'));
const ServersPage = lazy(() => import('./features/servers/ServersPage'));

export default function App() {
  useDraftSync();
  const selectRef = useRef<HTMLSelectElement>(null);

  const architectureId = useAtlasStore((s) => s.architectureId);
  const appMode = useAtlasStore((s) => s.appMode);
  const editorOpen = useAtlasStore((s) => s.editorOpen);
  const draftText = useAtlasStore((s) => s.draftText);
  const selectedId = useAtlasStore((s) => s.selectedId);
  const select = useAtlasStore((s) => s.select);
  const setArchitecture = useAtlasStore((s) => s.setArchitecture);
  const setNotice = useAtlasStore((s) => s.setNotice);
  const stopTrace = useAtlasStore((s) => s.stopTrace);
  const cloudArchitectures = useAtlasStore((s) => s.cloudArchitectures);

  const arch = useArchitecture();

  const [viewMode, setViewMode] = useState<'atlas' | 'blueprint' | 'draw' | 'servers'>(() => {
    if (window.location.pathname.startsWith('/draw')) return 'draw';
    if (window.location.pathname.startsWith('/servers')) return 'servers';
    return window.location.pathname.startsWith('/dashboard') ? 'blueprint' : 'atlas';
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname.startsWith('/draw')) setViewMode('draw');
      else if (window.location.pathname.startsWith('/servers')) setViewMode('servers');
      else setViewMode(window.location.pathname.startsWith('/dashboard') ? 'blueprint' : 'atlas');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [companyDrawerOpen, setCompanyDrawerOpen] = useState(false);
  const [saveModal, setSaveModal] = useState<{ open: boolean; mode: 'create' | 'settings' }>({
    open: false,
    mode: 'create',
  });

  const activeCloud = selectActiveCloud({ architectureId, cloudArchitectures });
  const isDraftBacked = isDraftBackedState({ architectureId, cloudArchitectures });
  const isBuild = appMode === 'build';
  const showYamlDrawer = isBuild && editorOpen && !sidebarCollapsed;

  // Global Keyboard Navigation: Cmd/Ctrl+K to switch architectures, `[` to collapse sidebar, Esc to close/stop trace
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isInput =
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName));

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (sidebarCollapsed) setSidebarCollapsed(false);
        window.setTimeout(() => selectRef.current?.focus(), 20);
        return;
      }

      if (e.key === '[' && !e.metaKey && !e.ctrlKey && !e.altKey && !isInput) {
        e.preventDefault();
        setSidebarCollapsed((c) => !c);
        return;
      }

      if (e.key === 'Escape' && !isInput && !companyDrawerOpen && !saveModal.open) {
        if (selectedId) select(null);
        stopTrace();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, select, stopTrace, companyDrawerOpen, saveModal.open, sidebarCollapsed]);

  const onShare = async () => {
    const url =
      activeCloud && !activeCloud.isReference && activeCloud.isPublic
        ? cloudShareUrl(activeCloud.slug)
        : (() => {
            const textToShare = isDraftBacked ? draftText : arch ? toYaml(arch) : '';
            return textToShare ? shareUrl(textToShare) : '';
          })();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Shareable link copied to clipboard');
    } catch {
      setNotice('Unable to copy link to clipboard');
    }
  };

  const navigateToDraw = () => {
    window.history.pushState({}, '', '/draw');
    setViewMode('draw');
  };

  const navigateToServers = () => {
    window.history.pushState({}, '', '/servers');
    setViewMode('servers');
  };

  if (viewMode === 'atlas') {
    return (
      <AtlasExperience
        onEnterDraw={navigateToDraw}
        onEnterServers={navigateToServers}
        onEnterBlueprint={(blueprintArchId) => {
          if (blueprintArchId) setArchitecture(blueprintArchId);
          if (!window.location.pathname.startsWith('/dashboard')) {
            window.history.pushState(null, '', '/dashboard');
          }
          setViewMode('blueprint');
        }}
      />
    );
  }

  if (viewMode === 'draw') {
    return (
      <Suspense fallback={<div style={{ width: '100vw', height: '100vh', background: '#0b1120' }} />}>
        <DrawPage
          onBackToApp={() => {
            window.history.pushState({}, '', '/');
            setViewMode('atlas');
          }}
        />
      </Suspense>
    );
  }

  if (viewMode === 'servers') {
    return (
      <Suspense fallback={<div style={{ width: '100vw', height: '100vh', background: '#0b1120' }} />}>
        <ServersPage
          onBackToApp={() => {
            window.history.pushState({}, '', '/');
            setViewMode('atlas');
          }}
        />
      </Suspense>
    );
  }

  return (
    <motion.div
      className={`workbench-app mode-${appMode}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      {/* Zone A: Left Control Rail */}
      <button
        type="button"
        onClick={navigateToDraw}
        style={{
          position: 'fixed',
          top: 14,
          right: 16,
          zIndex: 40,
          background: '#191b1f',
          color: '#f59e0b',
          borderTop: '1px solid #2e323b',
          borderLeft: '1px solid #2a2d35',
          borderRight: '1px solid #0b0c0e',
          borderBottom: '1px solid #090a0c',
          borderRadius: 4,
          padding: '6px 12px',
          fontSize: 11,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          fontWeight: 700,
          cursor: 'pointer',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04), 0 6px 16px rgba(0,0,0,0.45)',
        }}
      >
        ✎ Draw Studio
      </button>
      <WorkbenchSidebar
        selectRef={selectRef}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onOpenCompanies={() => setCompanyDrawerOpen(true)}
        onOpenSaveModal={(mode) => setSaveModal({ open: true, mode })}
        onShare={() => void onShare()}
      />

      {/* Toggleable Live YAML Drawer docked cleanly beside the left rail in Build mode */}
      {showYamlDrawer && (
        <Suspense fallback={<aside className="editor-panel muted">Loading YAML editor…</aside>}>
          <EditorPanel />
        </Suspense>
      )}

      {/* Zone B: Pure Edge-to-Edge Canvas + Contextual Right Sheet */}
      <main className="workbench-stage">
        <ReactFlowProvider>
          <Canvas
            sidebarCollapsed={sidebarCollapsed}
            onExpandSidebar={() => setSidebarCollapsed(false)}
          />
        </ReactFlowProvider>
        <DetailCard />
      </main>

      <CompanyDrawer open={companyDrawerOpen} onClose={() => setCompanyDrawerOpen(false)} />
      <SaveArchitectureModal
        open={saveModal.open}
        mode={saveModal.mode}
        onClose={() => setSaveModal((s) => ({ ...s, open: false }))}
      />
    </motion.div>
  );
}
