import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Network, Plus, Route } from 'lucide-react';
import {
  LAYERS,
  NODE_TYPES,
  referenceArchitectures,
  resolveStage,
  webEvolution,
  type InfraNode,
  type LayerId,
} from '@atlas/shared';
import { NodeIcon, layerClass } from '../ui/NodeIcon';

const LANE_ORDER: LayerId[] = ['physical', 'network', 'compute', 'services', 'data', 'platform'];

interface GuidePageProps {
  /** Opens the Studio on an architecture, optionally at a stage and with a trace running. */
  onOpenStudio: (architectureId: string, options?: { stage?: number; trace?: boolean }) => void;
}

/**
 * The public front page: the "Scaling a web app" reference told as five chapters.
 * Each stage shows what broke, what was added and the architecture grouped by layer;
 * the full topology is one click away in the Studio.
 */
export function GuidePage({ onOpenStudio }: GuidePageProps) {
  const stages = webEvolution.stages ?? [];
  const [stage, setStage] = useState(0);
  const view = useMemo(() => resolveStage(webEvolution, stage), [stage]);
  const current = view.stage;

  const lanes = useMemo(() => {
    const byLayer = new Map<LayerId, InfraNode[]>();
    for (const n of view.arch.nodes) {
      const list = byLayer.get(n.layer) ?? [];
      list.push(n);
      byLayer.set(n.layer, list);
    }
    return LANE_ORDER.filter((l) => byLayer.has(l)).map((l) => ({ layer: l, nodes: byLayer.get(l)! }));
  }, [view]);

  const { addedNodes, removedNodes, changedNodes, newIds, changedIds } = view.diff;
  const atStart = stage === 0;
  const atEnd = stage === stages.length - 1;

  return (
    <div className="guide">
      <section className="guide-hero" aria-labelledby="guide-title">
        <div className="guide-hero-text">
          <p className="guide-eyebrow">Guide · {webEvolution.name}</p>
          <h1 id="guide-title" className="guide-title">
            The same product at five sizes, from 1k to 10M users.
          </h1>
        </div>
        <p className="guide-lead">
          Each stage only adds what the previous one could not handle. Pick a stage to see what broke,
          what was added, and how the architecture looks at that size.
        </p>
      </section>

      <nav className="guide-stages" aria-label="Stages">
        {stages.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className="guide-stage"
            aria-current={i === stage ? 'step' : undefined}
            data-reached={i <= stage || undefined}
            onClick={() => setStage(i)}
          >
            <span className="guide-stage-bar" aria-hidden="true" />
            <span className="guide-stage-meta">
              <span>{String(i + 1).padStart(2, '0')}</span>
              <span>{s.scale}</span>
            </span>
            <span className="guide-stage-label">{s.label}</span>
          </button>
        ))}
      </nav>

      <div className="guide-body">
        <article className="guide-chapter" aria-live="polite">
          <div className="guide-badges">
            <span className="badge badge-secondary">
              Stage {stage + 1} of {stages.length}
            </span>
            {current?.scale && <span className="badge badge-outline">{current.scale}</span>}
          </div>
          <h2 className="guide-chapter-title">{current?.label}</h2>
          <p className="guide-chapter-summary">{current?.summary}</p>

          <section className="guide-changes" aria-label="What changed at this stage">
            <h3>What changed at this stage</h3>
            {atStart ? (
              <p className="guide-muted">The starting point: one server runs everything.</p>
            ) : (
              <>
                {addedNodes.length > 0 && (
                  <div className="guide-change-row">
                    <span className="guide-change-key">Added</span>
                    <span className="guide-change-list">
                      {addedNodes.map((n) => (
                        <span key={n.id} className="badge badge-brand">
                          <Plus size={12} aria-hidden="true" />
                          {n.label}
                        </span>
                      ))}
                    </span>
                  </div>
                )}
                {changedNodes.length > 0 && (
                  <div className="guide-change-row">
                    <span className="guide-change-key">Changed</span>
                    <span className="guide-change-list">
                      {changedNodes.map((c) => (
                        <span key={c.id} className="badge badge-outline" title={c.details.join(', ')}>
                          {c.label}
                        </span>
                      ))}
                    </span>
                  </div>
                )}
                {removedNodes.length > 0 && (
                  <div className="guide-change-row">
                    <span className="guide-change-key">Removed</span>
                    <span className="guide-change-list">
                      {removedNodes.map((n) => (
                        <span key={n.id} className="badge badge-outline badge-removed">
                          {n.label}
                        </span>
                      ))}
                    </span>
                  </div>
                )}
              </>
            )}
          </section>

          <div className="guide-actions">
            <button type="button" className="btn btn-outline" disabled={atStart} onClick={() => setStage(stage - 1)}>
              <ArrowLeft size={16} aria-hidden="true" />
              Previous
            </button>
            <button type="button" className="btn btn-primary" disabled={atEnd} onClick={() => setStage(stage + 1)}>
              Next Stage
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="guide-actions">
            <button type="button" className="btn btn-ghost" onClick={() => onOpenStudio(webEvolution.id, { stage })}>
              <Network size={16} aria-hidden="true" />
              Open in Studio
            </button>
            {(view.arch.traces?.length ?? 0) > 0 && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onOpenStudio(webEvolution.id, { stage, trace: true })}
              >
                <Route size={16} aria-hidden="true" />
                Trace a Request
              </button>
            )}
          </div>
        </article>

        <section className="guide-lanes" aria-label={`Architecture at stage ${stage + 1}`}>
          {lanes.map(({ layer, nodes }) => (
            <div key={layer} className={`guide-lane ${layerClass(layer)}`}>
              <div className="guide-lane-head">
                <span className="layer-dot" aria-hidden="true" />
                <h3>{LAYERS[layer].label}</h3>
                <span className="guide-lane-count">{nodes.length}</span>
              </div>
              {nodes.map((n) => {
                const isNew = newIds.has(n.id);
                const isChanged = changedIds.has(n.id);
                return (
                  <div
                    key={n.id}
                    className={`guide-node ${layerClass(n.layer)}${isNew ? ' is-new' : ''}${isChanged ? ' is-changed' : ''}`}
                  >
                    <span className="node-tile" aria-hidden="true">
                      <NodeIcon type={n.type} size={16} />
                    </span>
                    <span className="guide-node-text">
                      <span className="guide-node-label">
                        {n.label}
                        {n.replicas && n.replicas > 1 ? <span className="guide-node-rep"> ×{n.replicas}</span> : null}
                      </span>
                      <span className="guide-node-sub">{n.product ?? NODE_TYPES[n.type].label}</span>
                    </span>
                    {isNew && <span className="pill-new">New</span>}
                    {!isNew && isChanged && <span className="pill-changed">Changed</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </section>
      </div>

      <section className="guide-gallery" aria-labelledby="gallery-title">
        <div className="guide-gallery-head">
          <h2 id="gallery-title">Reference architectures</h2>
          <p className="guide-muted">Open any of them in the Studio to explore layers, trace requests or edit a copy.</p>
        </div>
        <div className="guide-gallery-grid">
          {referenceArchitectures.map((a) => (
            <button key={a.id} type="button" className="guide-card" onClick={() => onOpenStudio(a.id)}>
              <span className="guide-card-top">
                <span className="guide-card-title">{a.name}</span>
                <ArrowRight size={16} aria-hidden="true" className="guide-card-arrow" />
              </span>
              <span className="guide-card-desc">{a.description}</span>
              <span className="guide-card-meta">
                {a.scale && <span className="badge badge-secondary">{a.scale}</span>}
                <span className="badge badge-outline">{a.nodes.length} components</span>
                {(a.stages?.length ?? 0) > 0 && <span className="badge badge-outline">{a.stages!.length} stages</span>}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
