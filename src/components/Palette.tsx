import type { DragEvent } from 'react';
import { GROUP_KINDS, LAYERS, type GroupKind, type LayerId, type NodeType } from '../dsl/types';
import { DEFAULT_NODE_LAYER, GROUP_KIND_INFO, NODE_TYPES } from '../dsl/vocabulary';
import { NODE_TYPE_IDS } from '../dsl/schema';
import { addGroup, addNode } from '../dsl/edit';
import { useAtlasStore } from '../store/useAtlasStore';
import { useStagedView } from '../store/useStagedView';
import { useCanEdit } from '../store/useCanEdit';

/** Drag payload between the palette and the canvas. */
export const PALETTE_MIME = 'application/x-atlas-palette';
export type PalettePayload = { kind: 'node'; type: NodeType } | { kind: 'group'; groupKind: GroupKind };

const SECTIONS: { title: string; layers: LayerId[] }[] = [
  { title: 'Edge & network', layers: ['physical', 'network'] },
  { title: 'Compute & services', layers: ['compute', 'services'] },
  { title: 'Data', layers: ['data'] },
  { title: 'Platform', layers: ['platform'] },
];

function onDragStart(e: DragEvent, payload: PalettePayload) {
  e.dataTransfer.setData(PALETTE_MIME, JSON.stringify(payload));
  e.dataTransfer.effectAllowed = 'copy';
}

/** Component and box palette for the draft. Drag onto the canvas, or click to add. */
export function Palette() {
  const { canEdit, reason } = useCanEdit();
  const runEdit = useAtlasStore((s) => s.runEdit);
  const selectedId = useAtlasStore((s) => s.selectedId);
  const view = useStagedView();

  // A click adds into the selected box, or next to the selected component.
  const targetGroup = (): string | undefined => {
    if (!selectedId || !view) return undefined;
    if (view.arch.groups.some((g) => g.id === selectedId)) return selectedId;
    return view.arch.nodes.find((n) => n.id === selectedId)?.group;
  };

  return (
    <div className="palette">
      <div className="panel-title">Add</div>
      {!canEdit && <p className="muted small">{reason}</p>}
      <div className={`palette-body${canEdit ? '' : ' disabled'}`}>
        {SECTIONS.map((section) => (
          <div key={section.title}>
            <div className="palette-section">{section.title}</div>
            <div className="palette-grid">
              {NODE_TYPE_IDS.filter((t) => section.layers.includes(DEFAULT_NODE_LAYER[t])).map((t) => (
                <button
                  key={t}
                  className="palette-item"
                  draggable={canEdit}
                  disabled={!canEdit}
                  onDragStart={(e) => onDragStart(e, { kind: 'node', type: t })}
                  onClick={() => runEdit((text, ctx) => addNode(text, ctx, { type: t, group: targetGroup() }))}
                  title={`${NODE_TYPES[t].description} (${LAYERS[DEFAULT_NODE_LAYER[t]].label} layer)`}
                >
                  <span className="palette-glyph" style={{ background: NODE_TYPES[t].color }}>
                    {NODE_TYPES[t].glyph}
                  </span>
                  <span className="palette-label">{NODE_TYPES[t].label}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="palette-section">Boxes</div>
        <div className="palette-grid">
          {GROUP_KINDS.map((k) => (
            <button
              key={k}
              className="palette-item group"
              draggable={canEdit}
              disabled={!canEdit}
              onDragStart={(e) => onDragStart(e, { kind: 'group', groupKind: k })}
              onClick={() => runEdit((text, ctx) => addGroup(text, ctx, { kind: k, parent: targetGroup() }))}
            >
              <span className="palette-glyph">{GROUP_KIND_INFO[k].glyph}</span>
              <span className="palette-label">{GROUP_KIND_INFO[k].label}</span>
            </button>
          ))}
        </div>
        <ul className="palette-help">
          <li>Drop on a box to put it inside.</li>
          <li>Drag a component onto another box to move it.</li>
          <li>Drag from the dot under a component to connect.</li>
          <li>Select and press Delete to remove. Ctrl+Z undoes.</li>
        </ul>
      </div>
    </div>
  );
}
