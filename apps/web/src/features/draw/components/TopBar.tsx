import { useEffect, useRef, useState } from 'react';
import {
  Braces,
  Check,
  Cloud,
  CloudOff,
  CloudUpload,
  Download,
  ImageDown,
  LoaderCircle,
  PanelLeft,
  Redo2,
  Trash,
  Undo2,
} from 'lucide-react';
import { exportToJson, exportToPng, exportToSvg } from '../export';
import type { DrawTheme } from '../renderer';
import type { useCloudSync } from '../useCloudSync';
import { useDrawStore } from '../useDrawStore';

interface TopBarProps {
  theme: DrawTheme;
  diagramsOpen: boolean;
  onToggleDiagrams: () => void;
  sync: ReturnType<typeof useCloudSync>;
}

function SyncBadge({ sync }: { sync: TopBarProps['sync'] }) {
  if (sync.status === 'saving') {
    return (
      <span className="dw-sync" role="status">
        <LoaderCircle size={14} className="dw-spin" aria-hidden="true" />
        Saving…
      </span>
    );
  }
  if (sync.status === 'saved') {
    return (
      <span className="dw-sync is-ok" role="status" title="Changes save to your account automatically">
        <Cloud size={14} aria-hidden="true" />
        Saved
      </span>
    );
  }
  if (sync.status === 'error') {
    return (
      <span className="dw-sync is-bad" role="status" title={sync.error ?? undefined}>
        <CloudOff size={14} aria-hidden="true" />
        Not saved
      </span>
    );
  }
  if (sync.signedIn) {
    return (
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void sync.saveToAccount()}>
        <CloudUpload size={15} aria-hidden="true" />
        Save to account
      </button>
    );
  }
  return (
    <span className="dw-sync" title="Sign in to save diagrams to your account">
      <Check size={14} aria-hidden="true" />
      In this browser
    </span>
  );
}

export function TopBar({ theme, diagramsOpen, onToggleDiagrams, sync }: TopBarProps) {
  const diagramTitle = useDrawStore((s) => s.diagramTitle);
  const setDiagramTitle = useDrawStore((s) => s.setDiagramTitle);
  const elements = useDrawStore((s) => s.elements);
  const sketchMode = useDrawStore((s) => s.sketchMode);
  const canUndo = useDrawStore((s) => s.past.length > 0);
  const canRedo = useDrawStore((s) => s.future.length > 0);
  const undo = useDrawStore((s) => s.undo);
  const redo = useDrawStore((s) => s.redo);
  const clearCanvas = useDrawStore((s) => s.clearCanvas);
  const [exportOpen, setExportOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setExportOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [exportOpen]);

  return (
    <>
      <div className="dw-bar dw-bar-left">
        <button
          type="button"
          className={`dw-icon-btn${diagramsOpen ? ' is-active' : ''}`}
          onClick={onToggleDiagrams}
          aria-label="Diagrams"
          aria-expanded={diagramsOpen}
          title="Diagrams"
        >
          <PanelLeft size={16} />
        </button>
        <input
          className="dw-title"
          type="text"
          value={diagramTitle}
          onChange={(e) => setDiagramTitle(e.target.value)}
          aria-label="Diagram title"
          spellCheck={false}
        />
        <SyncBadge sync={sync} />
      </div>

      <div className="dw-bar dw-bar-right">
        <button type="button" className="dw-icon-btn" onClick={undo} disabled={!canUndo} title="Undo (⌘Z)" aria-label="Undo">
          <Undo2 size={16} />
        </button>
        <button type="button" className="dw-icon-btn" onClick={redo} disabled={!canRedo} title="Redo (⇧⌘Z)" aria-label="Redo">
          <Redo2 size={16} />
        </button>
        <span className="dw-sep" aria-hidden="true" />
        <div className="dw-menu-anchor" ref={menuRef}>
          <button
            type="button"
            className={`btn btn-outline btn-sm${exportOpen ? ' is-active' : ''}`}
            onClick={() => setExportOpen((o) => !o)}
            aria-expanded={exportOpen}
            disabled={elements.length === 0}
          >
            <Download size={15} aria-hidden="true" />
            Export
          </button>
          {exportOpen && (
            <div className="dw-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  void exportToPng(elements, diagramTitle, sketchMode, theme);
                }}
              >
                <ImageDown size={15} aria-hidden="true" />
                PNG image
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  void exportToSvg(elements, diagramTitle, sketchMode, theme);
                }}
              >
                <ImageDown size={15} aria-hidden="true" />
                SVG vector
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  exportToJson(elements, diagramTitle);
                }}
              >
                <Braces size={15} aria-hidden="true" />
                JSON data
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          className="dw-icon-btn"
          onClick={clearCanvas}
          disabled={elements.length === 0}
          title="Clear canvas (undo with ⌘Z)"
          aria-label="Clear canvas"
        >
          <Trash size={16} />
        </button>
      </div>
    </>
  );
}
