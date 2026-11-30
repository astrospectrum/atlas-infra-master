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
        background: 'rgba(15, 23, 42, 0.9)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(148, 163, 184, 0.18)',
        borderRadius: 10,
        padding: '4px 6px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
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
