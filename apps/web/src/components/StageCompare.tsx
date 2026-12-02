import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import { diffStages, NODE_TYPES, type InfraNode } from '@atlas/shared';
import { useArchitecture } from '../store/useArchitecture';
import { useAtlasStore } from '../store/useAtlasStore';
import { NodeIcon, layerClass } from '../ui/NodeIcon';

function NodeChip({ node, onPick }: { node: InfraNode; onPick?: () => void }) {
  return (
    <button type="button" className={`compare-node ${layerClass(node.layer)}`} onClick={onPick} disabled={!onPick}>
      <span className="node-tile" aria-hidden="true">
        <NodeIcon type={node.type} size={14} />
      </span>
      <span className="compare-node-text">
        <span className="compare-node-label">{node.label}</span>
        <span className="compare-node-sub">{node.product ?? NODE_TYPES[node.type].label}</span>
      </span>
    </button>
  );
}

/** Side panel that compares any two stages of the current architecture. */
export function StageCompare() {
  const arch = useArchitecture();
  const open = useAtlasStore((s) => s.compareOpen);
  const setOpen = useAtlasStore((s) => s.setCompareOpen);
  const stageIndex = useAtlasStore((s) => s.stageIndex);
  const setStage = useAtlasStore((s) => s.setStage);
  const select = useAtlasStore((s) => s.select);
  const requestCanvas = useAtlasStore((s) => s.requestCanvas);

  const stages = arch?.stages ?? [];
  const [from, setFrom] = useState(Math.max(0, stageIndex - 1));
  const [to, setTo] = useState(stageIndex);

  // Opening the panel starts from "previous stage → current stage".
  useEffect(() => {
    if (!open) return;
    setTo(stageIndex);
    setFrom(Math.max(0, stageIndex - 1));
  }, [open]); // eslint-disable-line -- reset only when the panel opens, not on every stage change

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  const diff = useMemo(() => (arch ? diffStages(arch, from, to) : null), [arch, from, to]);

  if (!open || !arch || stages.length < 2 || !diff) return null;

  const showOnCanvas = (id: string, stage: number) => {
    setStage(stage);
    select(id);
    requestCanvas({ kind: 'focus-node', id });
  };

  const total = diff.addedNodes.length + diff.removedNodes.length + diff.changedNodes.length;

  return (
    <aside className="compare-panel" aria-label="Compare stages">
      <div className="compare-head">
        <h2>Compare stages</h2>
        <button type="button" className="btn btn-ghost btn-icon" onClick={() => setOpen(false)} aria-label="Close comparison">
          <X size={16} />
        </button>
      </div>

      <div className="compare-pickers">
        <label className="compare-field">
          <span>From</span>
          <select value={from} onChange={(e) => setFrom(Number(e.target.value))}>
            {stages.map((s, i) => (
              <option key={s.id} value={i}>
                {i + 1}. {s.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
          aria-label="Swap stages"
          title="Swap"
        >
          <ArrowLeftRight size={16} />
        </button>
        <label className="compare-field">
          <span>To</span>
          <select value={to} onChange={(e) => setTo(Number(e.target.value))}>
            {stages.map((s, i) => (
              <option key={s.id} value={i}>
                {i + 1}. {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="compare-summary">
        <span className="badge badge-brand">+{diff.addedNodes.length} added</span>
        <span className="badge badge-outline">−{diff.removedNodes.length} removed</span>
        <span className="badge badge-outline">{diff.changedNodes.length} changed</span>
      </div>

      <div className="compare-body">
        {from === to && <p className="guide-muted">Pick two different stages.</p>}
        {from !== to && total === 0 && <p className="guide-muted">No component changes between these stages.</p>}

        {diff.addedNodes.length > 0 && (
          <section>
            <h3>Added in “{stages[to].label}”</h3>
            <div className="compare-list">
              {diff.addedNodes.map((n) => (
                <NodeChip key={n.id} node={n} onPick={() => showOnCanvas(n.id, to)} />
              ))}
            </div>
          </section>
        )}

        {diff.changedNodes.length > 0 && (
          <section>
            <h3>Changed</h3>
            <ul className="compare-changes">
              {diff.changedNodes.map((c) => (
                <li key={c.id}>
                  <button type="button" className="compare-change" onClick={() => showOnCanvas(c.id, to)}>
                    <span className="compare-node-label">{c.label}</span>
                    {c.details.map((d) => (
                      <span key={d} className="compare-node-sub">
                        {d}
                      </span>
                    ))}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {diff.removedNodes.length > 0 && (
          <section>
            <h3>Gone by “{stages[to].label}”</h3>
            <div className="compare-list is-removed">
              {diff.removedNodes.map((n) => (
                <NodeChip key={n.id} node={n} onPick={() => showOnCanvas(n.id, from)} />
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="compare-foot">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setStage(from)} aria-pressed={stageIndex === from}>
          Show “From” on canvas
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setStage(to)} aria-pressed={stageIndex === to}>
          Show “To” on canvas
        </button>
      </div>
    </aside>
  );
}
