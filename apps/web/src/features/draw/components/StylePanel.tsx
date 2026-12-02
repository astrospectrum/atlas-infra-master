import type { ArrowRouting, FillStyle, StrokeStyle } from '../types';
import { useDrawStore } from '../useDrawStore';

const STROKE_COLORS = ['#0f172a', '#e2e8f0', '#38bdf8', '#34d399', '#fbbf24', '#f87171', '#c084fc'];
const FILL_COLORS = ['#ffffff', '#e2e8f0', '#1e293b', '#0c4a6e', '#064e3b', '#78350f', '#7f1d1d'];

export function StylePanel() {
  const selectedIds = useDrawStore((s) => s.selectedIds);
  const elements = useDrawStore((s) => s.elements);
  const updateSelectedStyle = useDrawStore((s) => s.updateSelectedStyle);
  const bringToFront = useDrawStore((s) => s.bringToFront);
  const sendToBack = useDrawStore((s) => s.sendToBack);
  const groupSelected = useDrawStore((s) => s.groupSelected);
  const ungroupSelected = useDrawStore((s) => s.ungroupSelected);
  const deleteSelected = useDrawStore((s) => s.deleteSelected);

  if (selectedIds.length === 0) return null;

  const first = elements.find((el) => el.id === selectedIds[0]);
  if (!first) return null;

  const isConnector = first.type === 'arrow' || first.type === 'line';

  return (
    <div
      style={{
        position: 'fixed',
        top: 74,
        left: 16,
        zIndex: 30,
        width: 216,
        background: '#191b1f',
        borderTop: '1px solid #2e323b',
        borderLeft: '1px solid #2a2d35',
        borderRight: '1px solid #0b0c0e',
        borderBottom: '1px solid #090a0c',
        borderRadius: 5,
        padding: 12,
        color: '#e5e7eb',
        fontSize: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04), 0 10px 24px rgba(0,0,0,0.5)',
      }}
    >
      <div>
        <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>Stroke</div>
        <div style={{ display: 'flex', gap: 6 }}>
          {STROKE_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => updateSelectedStyle({ strokeColor: color })}
              style={{
                width: 22,
                height: 22,
                borderRadius: 6,
                background: color,
                border:
                  first.strokeColor === color
                    ? '2px solid #38bdf8'
                    : '1px solid rgba(255,255,255,0.2)',
                cursor: 'pointer',
              }}
            />
          ))}
        </div>
      </div>

      {!isConnector && first.type !== 'text' && first.type !== 'freedraw' && (
        <>
          <div>
            <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>Background</div>
            <div style={{ display: 'flex', gap: 6 }}>
              {FILL_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => updateSelectedStyle({ fillColor: color })}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    background: color,
                    border:
                      first.fillColor === color
                        ? '2px solid #38bdf8'
                        : '1px solid rgba(255,255,255,0.2)',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>Fill Style</div>
            <div style={{ display: 'flex', gap: 4 }}>
              {(['hachure', 'solid', 'none'] as FillStyle[]).map((fs) => (
                <button
                  key={fs}
                  type="button"
                  onClick={() => updateSelectedStyle({ fillStyle: fs })}
                  style={{
                    flex: 1,
                    padding: '4px 0',
                    borderRadius: 6,
                    border: '1px solid rgba(148,163,184,0.2)',
                    background:
                      first.fillStyle === fs ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                    color: first.fillStyle === fs ? '#7dd3fc' : '#cbd5e1',
                    fontSize: 11,
                    textTransform: 'capitalize',
                    cursor: 'pointer',
                  }}
                >
                  {fs}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <div>
        <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>Stroke Width</div>
        <div style={{ display: 'flex', gap: 4 }}>
          {[1, 2, 4].map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => updateSelectedStyle({ strokeWidth: w })}
              style={{
                flex: 1,
                padding: '4px 0',
                borderRadius: 6,
                border: '1px solid rgba(148,163,184,0.2)',
                background:
                  first.strokeWidth === w ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                color: first.strokeWidth === w ? '#7dd3fc' : '#cbd5e1',
                fontSize: 11,
                cursor: 'pointer',
              }}
            >
              {w === 1 ? 'Thin' : w === 2 ? 'Med' : 'Bold'}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>Line Style</div>
        <div style={{ display: 'flex', gap: 4 }}>
          {(['solid', 'dashed', 'dotted'] as StrokeStyle[]).map((ss) => (
            <button
              key={ss}
              type="button"
              onClick={() => updateSelectedStyle({ strokeStyle: ss })}
              style={{
                flex: 1,
                padding: '4px 0',
                borderRadius: 6,
                border: '1px solid rgba(148,163,184,0.2)',
                background:
                  first.strokeStyle === ss ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                color: first.strokeStyle === ss ? '#7dd3fc' : '#cbd5e1',
                fontSize: 11,
                textTransform: 'capitalize',
                cursor: 'pointer',
              }}
            >
              {ss}
            </button>
          ))}
        </div>
      </div>

      {isConnector && (
        <div>
          <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>Routing</div>
          <div style={{ display: 'flex', gap: 4 }}>
            {(['straight', 'curved', 'orthogonal'] as ArrowRouting[]).map((rt) => (
              <button
                key={rt}
                type="button"
                onClick={() => updateSelectedStyle({ routing: rt })}
                style={{
                  flex: 1,
                  padding: '4px 0',
                  borderRadius: 6,
                  border: '1px solid rgba(148,163,184,0.2)',
                  background:
                    (first.routing ?? 'straight') === rt
                      ? 'rgba(56, 189, 248, 0.2)'
                      : 'transparent',
                  color: (first.routing ?? 'straight') === rt ? '#7dd3fc' : '#cbd5e1',
                  fontSize: 10,
                  textTransform: 'capitalize',
                  cursor: 'pointer',
                }}
              >
                {rt === 'orthogonal' ? 'Elbow' : rt}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>Layers & Group</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
          <button
            type="button"
            onClick={bringToFront}
            style={{
              padding: '5px 6px',
              borderRadius: 6,
              border: '1px solid rgba(148,163,184,0.2)',
              background: 'rgba(51, 65, 85, 0.45)',
              color: '#e2e8f0',
              fontSize: 11,
              cursor: 'pointer',
            }}
          >
            To Front
          </button>
          <button
            type="button"
            onClick={sendToBack}
            style={{
              padding: '5px 6px',
              borderRadius: 6,
              border: '1px solid rgba(148,163,184,0.2)',
              background: 'rgba(51, 65, 85, 0.45)',
              color: '#e2e8f0',
              fontSize: 11,
              cursor: 'pointer',
            }}
          >
            To Back
          </button>
          {selectedIds.length > 1 && (
            <button
              type="button"
              onClick={groupSelected}
              style={{
                padding: '5px 6px',
                borderRadius: 6,
                border: '1px solid rgba(148,163,184,0.2)',
                background: 'rgba(51, 65, 85, 0.45)',
                color: '#e2e8f0',
                fontSize: 11,
                cursor: 'pointer',
              }}
            >
              Group
            </button>
          )}
          {first.groupId && (
            <button
              type="button"
              onClick={ungroupSelected}
              style={{
                padding: '5px 6px',
                borderRadius: 6,
                border: '1px solid rgba(148,163,184,0.2)',
                background: 'rgba(51, 65, 85, 0.45)',
                color: '#e2e8f0',
                fontSize: 11,
                cursor: 'pointer',
              }}
            >
              Ungroup
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={deleteSelected}
        style={{
          padding: '6px 0',
          borderRadius: 7,
          border: '1px solid rgba(239, 68, 68, 0.35)',
          background: 'rgba(239, 68, 68, 0.15)',
          color: '#fca5a5',
          fontSize: 11,
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        Delete Selected
      </button>
    </div>
  );
}
