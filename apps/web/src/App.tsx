import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { getArchitecture, resolveStage, toYaml } from '@atlas/shared';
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
import { AppHeader, VIEW_PATHS, viewFromPath, type AppView } from './shell/AppHeader';
import { GuidePage } from './guide/GuidePage';
import { CommandPalette } from './shell/CommandPalette';
import { StageCompare } from './components/StageCompare';
import { YamlTab } from './editor/YamlTab';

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
  const setEditorOpen = useAtlasStore((s) => s.setEditorOpen);
  const draftText = useAtlasStore((s) => s.draftText);
  const selectedId = useAtlasStore((s) => s.selectedId);
  const select = useAtlasStore((s) => s.select);
  const setArchitecture = useAtlasStore((s) => s.setArchitecture);
  const setStage = useAtlasStore((s) => s.setStage);
  const startTrace = useAtlasStore((s) => s.startTrace);
  const setNotice = useAtlasStore((s) => s.setNotice);
  const stopTrace = useAtlasStore((s) => s.stopTrace);
  const cloudArchitectures = useAtlasStore((s) => s.cloudArchitectures);

  const arch = useArchitecture();

  const [view, setView] = useState<AppView>(() => viewFromPath(window.location.pathname));
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [companyDrawerOpen, setCompanyDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [saveModal, setSaveModal] = useState<{ open: boolean; mode: 'create' | 'settings' }>({
    open: false,
    mode: 'create',
  });

  useEffect(() => {
    const onPopState = () => setView(viewFromPath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: AppView) => {
    if (window.location.pathname !== VIEW_PATHS[next]) {
      window.history.pushState(null, '', VIEW_PATHS[next]);
    }
    setView(next);
    window.scrollTo(0, 0);
  }, []);

  const openPalette = useCallback(() => setPaletteOpen(true), []);

  const openStudio = useCallback(
    (id: string, options?: { stage?: number; trace?: boolean }) => {
      setArchitecture(id);
      if (options?.stage) setStage(options.stage);
      if (options?.trace) {
        const ref = getArchitecture(id);
        const traceId = ref ? resolveStage(ref, options.stage ?? 0).arch.traces?.[0]?.id : undefined;
        if (traceId) startTrace(traceId);
      }
      navigate('studio');
    },
    [setArchitecture, setStage, startTrace, navigate],
  );

  const activeCloud = selectActiveCloud({ architectureId, cloudArchitectures });
  const isDraftBacked = isDraftBackedState({ architectureId, cloudArchitectures });
  const isBuild = appMode === 'build';
  const showYamlDrawer = isBuild && editorOpen && !sidebarCollapsed;
  const showYamlTab = isBuild && !editorOpen && !sidebarCollapsed;

  // ⌘/Ctrl+K opens the architecture switcher, `[` collapses the Studio sidebar, Esc clears selection/trace.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isInput =
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName));

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (view !== 'studio' || paletteOpen) return;

      if (e.key === '[' && !e.metaKey && !e.ctrlKey && !e.altKey && !isInput) {
        e.preventDefault();
        setSidebarCollapsed((c) => !c);
        return;
      }

      if (e.key.toLowerCase() === 'y' && isBuild && !e.metaKey && !e.ctrlKey && !e.altKey && !isInput) {
        e.preventDefault();
        setEditorOpen(!editorOpen);
        return;
      }

      if (e.key === 'Escape' && !isInput && !companyDrawerOpen && !saveModal.open) {
        if (selectedId) select(null);
        stopTrace();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, paletteOpen, selectedId, select, stopTrace, companyDrawerOpen, saveModal.open, isBuild, editorOpen, setEditorOpen]);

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

  const overlays = (
    <>
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        view={view}
        onNavigate={navigate}
      />
      <CompanyDrawer open={companyDrawerOpen} onClose={() => setCompanyDrawerOpen(false)} />
      <SaveArchitectureModal
        open={saveModal.open}
        mode={saveModal.mode}
        onClose={() => setSaveModal((s) => ({ ...s, open: false }))}
      />
    </>
  );

  const header = (
    <AppHeader
      current={view}
      onNavigate={navigate}
      onOpenCompanies={() => setCompanyDrawerOpen(true)}
      onOpenSaveModal={() => setSaveModal({ open: true, mode: 'create' })}
      onSearch={openPalette}
      context={
        view === 'studio' && arch ? (
          <span className="app-crumb" title={arch.name}>
            {arch.name}
          </span>
        ) : undefined
      }
    />
  );

  if (view === 'draw') {
    return (
      <div className="draw-shell">
        {header}
        <Suspense fallback={<div className="page-loading" />}>
          <DrawPage />
        </Suspense>
        {overlays}
      </div>
    );
  }

  if (view === 'guide') {
    return (
      <div className="app-page">
        {header}
        <main className="app-main">
          <GuidePage onOpenStudio={openStudio} />
        </main>
        {overlays}
      </div>
    );
  }

  if (view === 'servers') {
    return (
      <div className="app-page">
        {header}
        <main className="app-main">
          <Suspense fallback={<div className="page-loading" />}>
            <ServersPage />
          </Suspense>
        </main>
        {overlays}
      </div>
    );
  }

  return (
    <div className="studio-shell">
      {header}
      <div className={`workbench-app mode-${appMode}`}>
        <WorkbenchSidebar
          selectRef={selectRef}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onOpenCompanies={() => setCompanyDrawerOpen(true)}
          onOpenSaveModal={(mode) => setSaveModal({ open: true, mode })}
          onShare={() => void onShare()}
        />

        {/* YAML drawer docked beside the sidebar in Build mode */}
        {showYamlDrawer && (
          <Suspense fallback={<aside className="editor-panel muted">Loading YAML editor…</aside>}>
            <EditorPanel />
          </Suspense>
        )}
        {showYamlTab && <YamlTab />}

        <main className="workbench-stage">
          <ReactFlowProvider>
            <Canvas
              sidebarCollapsed={sidebarCollapsed}
              onExpandSidebar={() => setSidebarCollapsed(false)}
            />
          </ReactFlowProvider>
          <DetailCard />
          <StageCompare />
        </main>
      </div>
      {overlays}
    </div>
  );
}
