import { useStagedView } from '../store/useStagedView';
import type { StageView } from '../dsl/stages';
import { NODE_TYPES } from '../dsl/vocabulary';
import { LAYERS } from '../dsl/types';
import { CUSTOM_ID, useAtlasStore } from '../store/useAtlasStore';
import { Inspector } from './Inspector';

export function DetailCard() {
  const selectedId = useAtlasStore((s) => s.selectedId);
  const select = useAtlasStore((s) => s.select);
  const isDraft = useAtlasStore((s) => s.architectureId === CUSTOM_ID);
  const view = useStagedView();
  if (!view) return null;
  // Cards describe the selected stage: labels, products and "why" follow the overrides.
  const arch = view.arch;

  const node = arch.nodes.find((n) => n.id === selectedId);
  const group = arch.groups.find((g) => g.id === selectedId);

  // The user's own draft gets an editable card.
  if (isDraft && (node || group)) return <Inspector />;

  if (!node && !group) {
    return (
      <aside className="panel detail-card">
        <div className="panel-title">{arch.name}</div>
        <p className="muted">{arch.description}</p>
        {arch.scale && (
          <p>
            <span className="k">Scale</span> {arch.scale}
          </p>
        )}
        {view.stage && <StageSummary view={view} />}
        <p className="muted small">Click a component or a group to see what it does and why it is there.</p>
      </aside>
    );
  }

  if (group) {
    return (
      <aside className="panel detail-card">
        <div className="panel-title">
          <span className="kind">{group.kind}</span> {group.label}
          <button className="close" onClick={() => select(null)}>×</button>
        </div>
        <p>
          <span className="k">Layer</span> {LAYERS[group.layer].label}
        </p>
        {group.meta && <Meta meta={group.meta} />}
        {group.why && <Why text={group.why} />}
      </aside>
    );
  }

  const n = node!;
  const info = NODE_TYPES[n.type];
  const inbound = arch.edges.filter((e) => e.to === n.id);
  const outbound = arch.edges.filter((e) => e.from === n.id);
  const label = (id: string) => arch.nodes.find((x) => x.id === id)?.label ?? id;

  return (
    <aside className="panel detail-card">
      <div className="panel-title">
        <span className="glyph" style={{ background: info.color }}>{info.glyph}</span> {n.label}
        <button className="close" onClick={() => select(null)}>×</button>
      </div>
      <p>
        <span className="k">Type</span> {info.label}
        {n.product && (
          <>
            {' · '}
            <span className="k">Product</span> {n.product}
          </>
        )}
      </p>
      <p className="muted small">{info.description}</p>
      <p>
        <span className="k">Layer</span> {LAYERS[n.layer].label}
        {n.replicas && (
          <>
            {' · '}
            <span className="k">Replicas</span> {n.replicas}
          </>
        )}
      </p>
      {n.meta && <Meta meta={n.meta} />}
      <Why text={n.why} />
      {n.alternatives && n.alternatives.length > 0 && (
        <section>
          <h4>Alternatives</h4>
          <div className="chips">
            {n.alternatives.map((a) => (
              <span key={a} className="chip">{a}</span>
            ))}
          </div>
        </section>
      )}
      {(inbound.length > 0 || outbound.length > 0) && (
        <section>
          <h4>Connections</h4>
          <ul className="edges">
            {inbound.map((e, i) => (
              <li key={`in${i}`}>
                <span className="dir">←</span> <b>{label(e.from)}</b>
                {e.protocol && <code>{e.protocol}</code>}
                {e.why && <div className="muted small">{e.why}</div>}
              </li>
            ))}
            {outbound.map((e, i) => (
              <li key={`out${i}`}>
                <span className="dir">→</span> <b>{label(e.to)}</b>
                {e.protocol && <code>{e.protocol}</code>}
                {e.why && <div className="muted small">{e.why}</div>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}

function StageSummary({ view }: { view: StageView }) {
  const { stage, index, stages, diff } = view;
  if (!stage) return null;
  return (
    <section className="stage-card">
      <h4>
        Stage {index + 1} of {stages.length}
      </h4>
      <div className="stage-card-title">
        {stage.label}
        {stage.scale && <span className="stage-card-scale">{stage.scale}</span>}
      </div>
      <p>{stage.summary}</p>
      {diff.addedNodes.length > 0 && (
        <div className="stage-diff added">
          <span className="k">Added</span>
          {diff.addedNodes.map((n) => n.label).join(', ')}
        </div>
      )}
      {diff.changedNodes.length > 0 && (
        <div className="stage-diff changed">
          <span className="k">Changed</span>
          <ul>
            {diff.changedNodes.map((c) => (
              <li key={c.id}>
                <b>{c.label}</b>: {c.details.join('; ')}
              </li>
            ))}
          </ul>
        </div>
      )}
      {diff.removedNodes.length > 0 && (
        <div className="stage-diff removed">
          <span className="k">Removed</span>
          {diff.removedNodes.map((n) => n.label).join(', ')}
        </div>
      )}
      {index < stages.length - 1 && <p className="muted small">Press → or use the stage bar to see what breaks next.</p>}
    </section>
  );
}

function Meta({ meta }: { meta: Record<string, string> }) {
  return (
    <dl className="meta">
      {Object.entries(meta).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Why({ text }: { text: string }) {
  return (
    <section className="why">
      <h4>Why it is here</h4>
      <p>{text}</p>
    </section>
  );
}
