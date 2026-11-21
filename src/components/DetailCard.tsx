import { getArchitecture } from '../architectures';
import { NODE_TYPES } from '../dsl/vocabulary';
import { LAYERS } from '../dsl/types';
import { useAtlasStore } from '../store/useAtlasStore';

export function DetailCard() {
  const architectureId = useAtlasStore((s) => s.architectureId);
  const selectedId = useAtlasStore((s) => s.selectedId);
  const select = useAtlasStore((s) => s.select);
  const arch = getArchitecture(architectureId);
  if (!arch) return null;

  const node = arch.nodes.find((n) => n.id === selectedId);
  const group = arch.groups.find((g) => g.id === selectedId);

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
