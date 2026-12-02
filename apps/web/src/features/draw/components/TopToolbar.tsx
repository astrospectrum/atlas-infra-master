import {
  ArrowRight,
  Circle,
  Database,
  Diamond,
  Grid3x3,
  Magnet,
  MousePointer2,
  Pencil,
  PenLine,
  Shapes,
  Slash,
  Square,
  Type,
  type LucideIcon,
} from 'lucide-react';
import type { ToolType } from '../types';
import { useDrawStore } from '../useDrawStore';

const TOOLS: { id: ToolType; label: string; shortcut: string; icon: LucideIcon }[] = [
  { id: 'select', label: 'Select', shortcut: 'V', icon: MousePointer2 },
  { id: 'rectangle', label: 'Box', shortcut: 'R', icon: Square },
  { id: 'cylinder', label: 'Database', shortcut: 'D', icon: Database },
  { id: 'diamond', label: 'Diamond', shortcut: 'M', icon: Diamond },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: Circle },
  { id: 'arrow', label: 'Arrow', shortcut: 'A', icon: ArrowRight },
  { id: 'line', label: 'Line', shortcut: 'L', icon: Slash },
  { id: 'freedraw', label: 'Pen', shortcut: 'P', icon: Pencil },
  { id: 'text', label: 'Text', shortcut: 'T', icon: Type },
];

interface TopToolbarProps {
  libraryOpen: boolean;
  onToggleLibrary: () => void;
}

export function TopToolbar({ libraryOpen, onToggleLibrary }: TopToolbarProps) {
  const activeTool = useDrawStore((s) => s.activeTool);
  const setActiveTool = useDrawStore((s) => s.setActiveTool);
  const gridEnabled = useDrawStore((s) => s.gridEnabled);
  const toggleGrid = useDrawStore((s) => s.toggleGrid);
  const snapToGrid = useDrawStore((s) => s.snapToGrid);
  const toggleSnapToGrid = useDrawStore((s) => s.toggleSnapToGrid);
  const sketchMode = useDrawStore((s) => s.sketchMode);
  const toggleSketchMode = useDrawStore((s) => s.toggleSketchMode);

  return (
    <div className="dw-bar dw-toolbar" role="toolbar" aria-label="Drawing tools">
      {TOOLS.map(({ id, label, shortcut, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={`dw-icon-btn${activeTool === id ? ' is-active' : ''}`}
          onClick={() => setActiveTool(id)}
          title={`${label} (${shortcut})`}
          aria-label={label}
          aria-pressed={activeTool === id}
        >
          <Icon size={16} />
          <span className="dw-key" aria-hidden="true">{shortcut}</span>
        </button>
      ))}
      <span className="dw-sep" aria-hidden="true" />
      <button
        type="button"
        className={`dw-icon-btn dw-wide${libraryOpen ? ' is-active' : ''}`}
        onClick={onToggleLibrary}
        aria-expanded={libraryOpen}
        title="Infrastructure components (I)"
      >
        <Shapes size={16} aria-hidden="true" />
        <span>Components</span>
      </button>
      <span className="dw-sep" aria-hidden="true" />
      <button
        type="button"
        className={`dw-icon-btn${sketchMode ? ' is-active' : ''}`}
        onClick={toggleSketchMode}
        aria-pressed={sketchMode}
        title={sketchMode ? 'Hand-drawn lines (click for crisp)' : 'Crisp lines (click for hand-drawn)'}
        aria-label="Hand-drawn style"
      >
        <PenLine size={16} />
      </button>
      <button
        type="button"
        className={`dw-icon-btn${gridEnabled ? ' is-active' : ''}`}
        onClick={toggleGrid}
        aria-pressed={gridEnabled}
        title="Dot grid"
        aria-label="Dot grid"
      >
        <Grid3x3 size={16} />
      </button>
      <button
        type="button"
        className={`dw-icon-btn${snapToGrid ? ' is-active' : ''}`}
        onClick={toggleSnapToGrid}
        aria-pressed={snapToGrid}
        title="Snap to grid"
        aria-label="Snap to grid"
      >
        <Magnet size={16} />
      </button>
    </div>
  );
}
