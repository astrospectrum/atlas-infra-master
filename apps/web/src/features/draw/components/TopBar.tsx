import { useState } from 'react';
import { exportToJson, exportToPng, exportToSvg } from '../export';
import { useDrawStore } from '../useDrawStore';

interface TopBarProps {
  onBackToApp: () => void;
}

export function TopBar({ onBackToApp }: TopBarProps) {
  const diagramTitle = useDrawStore((s) => s.diagramTitle);
  const setDiagramTitle = useDrawStore((s) => s.setDiagramTitle);
  const elements = useDrawStore((s) => s.elements);
  const sketchMode = useDrawStore((s) => s.sketchMode);
  const past = useDrawStore((s) => s.past);
  const future = useDrawStore((s) => s.future);
  const undo = useDrawStore((s) => s.undo);
  const redo = useDrawStore((s) => s.redo);
  const clearCanvas = useDrawStore((s) => s.clearCanvas);
  const [exportFormat, setExportFormat] = useState<'png' | 'svg' | null>(null);

  const handleExportWithTheme = (exportTheme: 'dark' | 'light') => {
    if (exportFormat === 'png') {
      exportToPng(elements, diagramTitle, sketchMode, exportTheme);
    } else if (exportFormat === 'svg') {
      exportToSvg(elements, diagramTitle, sketchMode, exportTheme);
    }
    setExportFormat(null);
  };

  return (
    <>
      {/* Top-Left: Back to App + Diagram Title */}
      <div
        style={{
          position: 'fixed',
          top: 14,
          left: 16,
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          background: '#191b1f',
          borderTop: '1px solid #2e323b',
          borderLeft: '1px solid #2a2d35',
          borderRight: '1px solid #0b0c0e',
          borderBottom: '1px solid #090a0c',
          borderRadius: 5,
          padding: '6px 10px',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04), 0 8px 20px rgba(0,0,0,0.45)',
        }}
      >
        <button
          type="button"
          onClick={onBackToApp}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            background: '#22252b',
            color: '#d1d5db',
            border: '1px solid #343841',
            borderRadius: 4,
            padding: '5px 10px',
            fontSize: 11,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <span>←</span>
          <span>EXIT</span>
        </button>

        <input
          type="text"
          value={diagramTitle}
          onChange={(e) => setDiagramTitle(e.target.value)}
          aria-label="Diagram title"
          style={{
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: '#f8fafc',
            fontSize: 13,
            fontWeight: 600,
            width: 180,
          }}
        />
      </div>

      {/* Top-Right: Undo/Redo + Export + Clear */}
      <div
        style={{
          position: 'fixed',
          top: 14,
          right: 16,
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          background: '#191b1f',
          borderTop: '1px solid #2e323b',
          borderLeft: '1px solid #2a2d35',
          borderRight: '1px solid #0b0c0e',
          borderBottom: '1px solid #090a0c',
          borderRadius: 5,
          padding: '6px 8px',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04), 0 8px 20px rgba(0,0,0,0.45)',
        }}
      >
        <button
          type="button"
          onClick={undo}
          disabled={past.length === 0}
          title="Undo (Ctrl+Z)"
          style={{
            background: 'transparent',
            color: past.length === 0 ? '#475569' : '#e2e8f0',
            border: 'none',
            borderRadius: 6,
            padding: '5px 8px',
            fontSize: 12,
            fontWeight: 600,
            cursor: past.length === 0 ? 'not-allowed' : 'pointer',
          }}
        >
          ↶ Undo
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={future.length === 0}
          title="Redo (Ctrl+Y)"
          style={{
            background: 'transparent',
            color: future.length === 0 ? '#475569' : '#e2e8f0',
            border: 'none',
            borderRadius: 6,
            padding: '5px 8px',
            fontSize: 12,
            fontWeight: 600,
            cursor: future.length === 0 ? 'not-allowed' : 'pointer',
          }}
        >
          ↷ Redo
        </button>

        <div style={{ width: 1, height: 18, background: 'rgba(148, 163, 184, 0.2)' }} />

        <button
          type="button"
          onClick={() => setExportFormat('png')}
          style={{
            background: 'rgba(56, 189, 248, 0.15)',
            color: '#7dd3fc',
            border: '1px solid rgba(56, 189, 248, 0.3)',
            borderRadius: 6,
            padding: '5px 9px',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          PNG
        </button>
        <button
          type="button"
          onClick={() => setExportFormat('svg')}
          style={{
            background: 'rgba(56, 189, 248, 0.15)',
            color: '#7dd3fc',
            border: '1px solid rgba(56, 189, 248, 0.3)',
            borderRadius: 6,
            padding: '5px 9px',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          SVG
        </button>
        <button
          type="button"
          onClick={() => exportToJson(elements, diagramTitle)}
          style={{
            background: 'rgba(56, 189, 248, 0.15)',
            color: '#7dd3fc',
            border: '1px solid rgba(56, 189, 248, 0.3)',
            borderRadius: 6,
            padding: '5px 9px',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          JSON
        </button>

        <div style={{ width: 1, height: 18, background: 'rgba(148, 163, 184, 0.2)' }} />

        <button
          type="button"
          onClick={clearCanvas}
          title="Clear canvas"
          style={{
            background: 'rgba(239, 68, 68, 0.15)',
            color: '#fca5a5',
            border: '1px solid rgba(239, 68, 68, 0.28)',
            borderRadius: 6,
            padding: '5px 9px',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Clear
        </button>
      </div>

      {exportFormat && (
        <div
          onClick={() => setExportFormat(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            background: 'rgba(2, 6, 23, 0.55)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#0f172a',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              borderRadius: 12,
              padding: 18,
              width: 300,
              color: '#f8fafc',
              boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 700 }}>
              Export {exportFormat.toUpperCase()}
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Choose the background theme for your exported image:
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => handleExportWithTheme('dark')}
                style={{
                  flex: 1,
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  background: '#0b1120',
                  color: '#f8fafc',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ☾ Dark Mode
              </button>
              <button
                type="button"
                onClick={() => handleExportWithTheme('light')}
                style={{
                  flex: 1,
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid rgba(148, 163, 184, 0.25)',
                  background: '#f8fafc',
                  color: '#0f172a',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ☀ Light Mode
              </button>
            </div>
            <button
              type="button"
              onClick={() => setExportFormat(null)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                fontSize: 12,
                cursor: 'pointer',
                alignSelf: 'flex-end',
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  );
}
