import type { ToolType } from '../types';
import { useDrawStore } from '../useDrawStore';

const TOOLS: { id: ToolType; label: string; shortcut: string; icon: string }[] = [
  { id: 'select', label: 'Select', shortcut: 'V', icon: '↖' },
  { id: 'rectangle', label: 'Service / Box', shortcut: 'R', icon: '▭' },
  { id: 'cylinder', label: 'Database', shortcut: 'D', icon: '⛁' },
  { id: 'diamond', label: 'Decision / LB', shortcut: 'M', icon: '◇' },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: '◯' },
  { id: 'arrow', label: 'Arrow', shortcut: 'A', icon: '→' },
  { id: 'line', label: 'Line', shortcut: 'L', icon: '╱' },
  { id: 'freedraw', label: 'Draw', shortcut: 'P', icon: '✎' },
  { id: 'text', label: 'Text', shortcut: 'T', icon: 'T' },
];

export function TopToolbar() {
  const activeTool = useDrawStore((s) => s.activeTool);
  const setActiveTool = useDrawStore((s) => s.setActiveTool);
  const gridEnabled = useDrawStore((s) => s.gridEnabled);
  const toggleGrid = useDrawStore((s) => s.toggleGrid);
  const snapToGrid = useDrawStore((s) => s.snapToGrid);
  const toggleSnapToGrid = useDrawStore((s) => s.toggleSnapToGrid);
  const sketchMode = useDrawStore((s) => s.sketchMode);
  const toggleSketchMode = useDrawStore((s) => s.toggleSketchMode);
  const theme = useDrawStore((s) => s.theme);
  const toggleTheme = useDrawStore((s) => s.toggleTheme);

  return (
    <div
      style={{
        position: 'fixed',
        top: 14,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 30,
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        background: '#191b1f',
        borderTop: '1px solid #2e323b',
        borderLeft: '1px solid #2a2d35',
        borderRight: '1px solid #0b0c0e',
        borderBottom: '1px solid #090a0c',
        borderRadius: 5,
        padding: '5px 8px',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04), 0 8px 20px rgba(0,0,0,0.45)',
      }}
    >
      {TOOLS.map((tool) => {
        const active = activeTool === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            onClick={() => setActiveTool(tool.id)}
            title={`${tool.label} (${tool.shortcut})`}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 34,
              height: 32,
              borderRadius: 4,
              border: active ? '1px solid #f59e0b' : '1px solid transparent',
              background: active ? '#262930' : 'transparent',
              color: active ? '#f59e0b' : '#cbd5e1',
              fontSize: 15,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {tool.icon}
          </button>
        );
      })}

      <div style={{ width: 1, height: 20, background: 'rgba(148, 163, 184, 0.2)', margin: '0 4px' }} />

      <button
        type="button"
        onClick={toggleSketchMode}
        title="Toggle Hand-Drawn Sketch vs Crisp Technical Lines"
        style={{
          padding: '5px 9px',
          borderRadius: 7,
          border: '1px solid rgba(148, 163, 184, 0.2)',
          background: sketchMode ? 'rgba(168, 85, 247, 0.2)' : 'rgba(51, 65, 85, 0.45)',
          color: sketchMode ? '#d8b4fe' : '#cbd5e1',
          fontSize: 11,
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {sketchMode ? 'Sketch' : 'Crisp'}
      </button>

      <button
        type="button"
        onClick={toggleGrid}
        title="Toggle Dot Grid"
        style={{
          padding: '5px 9px',
          borderRadius: 7,
          border: '1px solid rgba(148, 163, 184, 0.2)',
          background: gridEnabled ? 'rgba(56, 189, 248, 0.18)' : 'transparent',
          color: gridEnabled ? '#7dd3fc' : '#94a3b8',
          fontSize: 11,
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        Grid
      </button>

      <button
        type="button"
        onClick={toggleSnapToGrid}
        title="Toggle Snap to Grid"
        style={{
          padding: '5px 9px',
          borderRadius: 7,
          border: '1px solid rgba(148, 163, 184, 0.2)',
          background: snapToGrid ? 'rgba(56, 189, 248, 0.18)' : 'transparent',
          color: snapToGrid ? '#7dd3fc' : '#94a3b8',
          fontSize: 11,
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        Snap
      </button>

      <button
        type="button"
        onClick={toggleTheme}
        title="Toggle Light / Dark Mode"
        style={{
          padding: '5px 9px',
          borderRadius: 7,
          border: '1px solid rgba(148, 163, 184, 0.2)',
          background: theme === 'light' ? 'rgba(251, 191, 36, 0.2)' : 'transparent',
          color: theme === 'light' ? '#fbbf24' : '#94a3b8',
          fontSize: 11,
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {theme === 'light' ? '☀ Light' : '☾ Dark'}
      </button>
    </div>
  );
}
