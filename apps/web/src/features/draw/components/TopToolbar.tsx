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
        background: 'rgba(15, 23, 42, 0.92)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(148, 163, 184, 0.18)',
        borderRadius: 12,
        padding: '5px 8px',
        boxShadow: '0 8px 28px rgba(0,0,0,0.4)',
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
              borderRadius: 8,
              border: active ? '1px solid rgba(56, 189, 248, 0.5)' : '1px solid transparent',
              background: active ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
              color: active ? '#7dd3fc' : '#cbd5e1',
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
