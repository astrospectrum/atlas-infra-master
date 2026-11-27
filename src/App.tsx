import { lazy, Suspense } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { architectures } from './architectures';
import { CUSTOM_ID, historyState, useAtlasStore } from './store/useAtlasStore';
import { useArchitecture } from './store/useArchitecture';
import { useDraftSync } from './store/useDraftSync';
import { editCopy } from './store/draftActions';
import { Canvas } from './components/Canvas';
import { LayerPanel } from './components/LayerPanel';
import { DetailCard } from './components/DetailCard';

// CodeMirror is only needed once someone opens the editor.
const EditorPanel = lazy(() => import('./editor/EditorPanel'));

export default function App() {
  useDraftSync();
  const architectureId = useAtlasStore((s) => s.architectureId);
  const setArchitecture = useAtlasStore((s) => s.setArchitecture);
  const editorOpen = useAtlasStore((s) => s.editorOpen);
  const setEditorOpen = useAtlasStore((s) => s.setEditorOpen);
  const draftName = useAtlasStore((s) => s.draft?.name);
  // Two primitive selectors: an object selector would re-render forever.
  const canUndo = useAtlasStore((s) => historyState(s).canUndo);
  const canRedo = useAtlasStore((s) => historyState(s).canRedo);
  const undo = useAtlasStore((s) => s.undo);
  const redo = useAtlasStore((s) => s.redo);
  const arch = useArchitecture();

  const isDraft = architectureId === CUSTOM_ID;
  const showEditor = isDraft && editorOpen;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src="/atlas.svg" alt="" width={22} height={22} />
          Atlas Infra
        </div>
        <select value={architectureId} onChange={(e) => setArchitecture(e.target.value)}>
          <optgroup label="Gallery">
            {architectures.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Yours">
            <option value={CUSTOM_ID}>✎ {draftName ?? 'My draft'}</option>
          </optgroup>
        </select>
        {isDraft ? (
          <>
            <button className="topbar-btn" onClick={() => setEditorOpen(!editorOpen)}>
              {editorOpen ? 'Hide YAML' : 'Show YAML'}
            </button>
            <span className="topbar-group">
              <button className="topbar-btn" onClick={undo} disabled={!canUndo} title="Undo canvas edit (Ctrl+Z)">
                ↶
              </button>
              <button className="topbar-btn" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)">
                ↷
              </button>
            </span>
          </>
        ) : (
          arch && (
            <button className="topbar-btn" onClick={() => editCopy(arch)} title="Open this architecture in the editor as your own draft">
              ✎ Edit a copy
            </button>
          )
        )}
        <a className="gh" href="https://github.com" target="_blank" rel="noreferrer">
          open source · MIT
        </a>
      </header>
      <main className={`layout${showEditor ? ' with-editor' : ''}`}>
        <LayerPanel />
        <ReactFlowProvider>
          <Canvas />
        </ReactFlowProvider>
        {showEditor ? (
          <Suspense fallback={<aside className="editor-panel muted">Loading editor…</aside>}>
            <EditorPanel />
          </Suspense>
        ) : (
          <DetailCard />
        )}
      </main>
    </div>
  );
}
