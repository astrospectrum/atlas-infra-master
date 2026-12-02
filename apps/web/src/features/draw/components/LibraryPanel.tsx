import { useState, type DragEvent } from 'react';
import { Search, X } from 'lucide-react';
import { NODE_TYPES, type NodeType } from '@atlas/shared';
import { NodeIcon, layerClass } from '../../../ui/NodeIcon';
import { LIBRARY_MIME, LIBRARY_SECTIONS } from '../library';

interface LibraryPanelProps {
  onClose: () => void;
  onAdd: (type: NodeType) => void;
}

/** Infrastructure components (the Studio vocabulary) as cards to click or drag onto the canvas. */
export function LibraryPanel({ onClose, onAdd }: LibraryPanelProps) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const sections = LIBRARY_SECTIONS.map((s) => ({
    ...s,
    types: s.types.filter((t) => !q || `${NODE_TYPES[t].label} ${t} ${s.label}`.toLowerCase().includes(q)),
  })).filter((s) => s.types.length > 0);

  const onDragStart = (e: DragEvent, type: NodeType) => {
    e.dataTransfer.setData(LIBRARY_MIME, type);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside className="dw-panel dw-side" aria-label="Components">
      <div className="dw-panel-head">
        <span>Components</span>
        <button type="button" className="dw-icon-btn" onClick={onClose} aria-label="Close components">
          <X size={16} />
        </button>
      </div>
      <label className="dw-search">
        <Search size={14} aria-hidden="true" />
        <input
          type="search"
          placeholder="Search components"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search components"
        />
      </label>
      <p className="dw-hint">Click to add in the middle, or drag onto the canvas.</p>
      <div className="dw-scroll">
        {sections.map((s) => (
          <section key={s.layer} className="dw-section">
            <h3 className={layerClass(s.layer)}>
              <span className="layer-dot" aria-hidden="true" />
              {s.label}
            </h3>
            <div className="dw-lib-grid">
              {s.types.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`dw-lib-item ${layerClass(s.layer)}`}
                  draggable
                  onDragStart={(e) => onDragStart(e, t)}
                  onClick={() => onAdd(t)}
                  title={NODE_TYPES[t].description}
                >
                  <span className="node-tile" aria-hidden="true">
                    <NodeIcon type={t} size={16} />
                  </span>
                  <span>{NODE_TYPES[t].label}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
        {sections.length === 0 && <p className="dw-hint">No component matches “{query}”.</p>}
      </div>
    </aside>
  );
}
