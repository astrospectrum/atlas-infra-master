import { Minus, Plus } from 'lucide-react';
import { useDrawStore } from '../useDrawStore';

export function ZoomControls() {
  const viewport = useDrawStore((s) => s.viewport);
  const setViewport = useDrawStore((s) => s.setViewport);

  const zoomBy = (factor: number) => {
    const zoom = Math.min(3, Math.max(0.2, viewport.zoom * factor));
    // Zoom around the middle of the window rather than the top-left corner.
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const wx = (cx - viewport.x) / viewport.zoom;
    const wy = (cy - viewport.y) / viewport.zoom;
    setViewport({ zoom, x: cx - wx * zoom, y: cy - wy * zoom });
  };

  return (
    <div className="dw-bar dw-zoom" role="group" aria-label="Zoom">
      <button type="button" className="dw-icon-btn" onClick={() => zoomBy(1 / 1.15)} aria-label="Zoom out" title="Zoom out">
        <Minus size={16} />
      </button>
      <button
        type="button"
        className="dw-zoom-value"
        onClick={() => setViewport({ zoom: 1, x: 0, y: 0 })}
        title="Reset zoom and position"
      >
        {Math.round(viewport.zoom * 100)}%
      </button>
      <button type="button" className="dw-icon-btn" onClick={() => zoomBy(1.15)} aria-label="Zoom in" title="Zoom in">
        <Plus size={16} />
      </button>
    </div>
  );
}
