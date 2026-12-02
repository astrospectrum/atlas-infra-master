import { useDrawStore } from '../useDrawStore';

export function ZoomControls() {
  const viewport = useDrawStore((s) => s.viewport);
  const setViewport = useDrawStore((s) => s.setViewport);

  const zoomBy = (factor: number) => {
    const nextZoom = Math.min(3, Math.max(0.2, viewport.zoom * factor));
    setViewport({ zoom: nextZoom });
  };

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 16,
        left: 16,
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
        padding: '4px 6px',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04), 0 8px 20px rgba(0,0,0,0.45)',
      }}
    >
      <button
        type="button"
        onClick={() => zoomBy(0.85)}
        style={{
          width: 28,
          height: 26,
          background: 'transparent',
          color: '#e2e8f0',
          border: 'none',
          borderRadius: 6,
          fontSize: 15,
          cursor: 'pointer',
        }}
      >
        −
      </button>
      <button
        type="button"
        onClick={() => setViewport({ zoom: 1, x: 0, y: 0 })}
        title="Reset zoom & pan"
        style={{
          minWidth: 50,
          height: 26,
          background: 'transparent',
          color: '#cbd5e1',
          border: 'none',
          borderRadius: 6,
          fontSize: 12,
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        {Math.round(viewport.zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={() => zoomBy(1.15)}
        style={{
          width: 28,
          height: 26,
          background: 'transparent',
          color: '#e2e8f0',
          border: 'none',
          borderRadius: 6,
          fontSize: 15,
          cursor: 'pointer',
        }}
      >
        +
      </button>
    </div>
  );
}
