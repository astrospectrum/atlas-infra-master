import { LAYERS } from '../dsl/types';
import { useArchitecture } from '../store/useArchitecture';
import { useAtlasStore } from '../store/useAtlasStore';
import { TracePanel } from './TracePanel';
import { Palette } from './Palette';
import { CUSTOM_ID } from '../store/useAtlasStore';

export function LayerPanel() {
  const architectureId = useAtlasStore((s) => s.architectureId);
  const active = useAtlasStore((s) => s.activeLayers);
  const toggle = useAtlasStore((s) => s.toggleLayer);
  const setAll = useAtlasStore((s) => s.setAllLayers);
  const arch = useArchitecture();
  if (!arch) return null;

  return (
    <aside className="panel layer-panel">
      {architectureId === CUSTOM_ID && <Palette />}
      <div className="panel-title">
        Layers
        <span className="panel-actions">
          <button onClick={() => setAll(arch.layers)}>all</button>
          <button onClick={() => setAll([])}>none</button>
        </span>
      </div>
      {arch.layers.map((id) => {
        const layer = LAYERS[id];
        const on = active.has(id);
        return (
          <label key={id} className={`layer-row${on ? ' on' : ''}`} title={layer.description}>
            <input type="checkbox" checked={on} onChange={() => toggle(id)} />
            <span className="layer-label">{layer.label}</span>
            <span className="layer-desc">{layer.description}</span>
          </label>
        );
      })}
      <TracePanel />
    </aside>
  );
}
