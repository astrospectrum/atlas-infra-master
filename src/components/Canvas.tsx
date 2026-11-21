import { useEffect, useMemo, useRef, useState } from 'react';
import { Background, Controls, MiniMap, ReactFlow, type NodeMouseHandler } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { CUSTOM_ID, useAtlasStore } from '../store/useAtlasStore';
import { useArchitecture } from '../store/useArchitecture';
import { filterByLayers } from '../layout/filter';
import { layoutGraph, type AtlasEdge, type AtlasNode } from '../layout/elk';
import { InfraNodeView } from './InfraNodeView';
import { GroupNodeView } from './GroupNodeView';
import { TraceBar } from './TracePanel';

const nodeTypes = { infra: InfraNodeView, zone: GroupNodeView };

export function Canvas() {
  const architectureId = useAtlasStore((s) => s.architectureId);
  const activeLayers = useAtlasStore((s) => s.activeLayers);
  const select = useAtlasStore((s) => s.select);
  const traceId = useAtlasStore((s) => s.traceId);
  const traceStep = useAtlasStore((s) => s.traceStep);
  const draftTextRev = useAtlasStore((s) => s.draftTextRev);
  const editorOpen = useAtlasStore((s) => s.editorOpen);

  const [nodes, setNodes] = useState<AtlasNode[]>([]);
  const [edges, setEdges] = useState<AtlasEdge[]>([]);
  const [busy, setBusy] = useState(false);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [layoutError, setLayoutError] = useState<string | null>(null);
  const lastFitKey = useRef('');
  const shownCount = useRef(0);

  const arch = useArchitecture();
  const isDraft = architectureId === CUSTOM_ID;

  // Refit when the user switches architecture, toggles layers or loads a new
  // document. Plain edits in the editor keep the current viewport.
  const fitKey = `${architectureId}|${[...activeLayers].sort().join(',')}|${isDraft ? draftTextRev : ''}`;

  useEffect(() => {
    if (!arch) {
      shownCount.current = 0;
      setNodes([]);
      setEdges([]);
      return;
    }
    let cancelled = false;
    if (!isDraft) setBusy(true);
    layoutGraph(filterByLayers(arch, activeLayers))
      .then(({ nodes: laidNodes, edges: laidEdges }) => {
        if (cancelled) return;
        setLayoutError(null);
        setBusy(false);
        const needsFit = fitKey !== lastFitKey.current || shownCount.current === 0;
        lastFitKey.current = fitKey;
        shownCount.current = laidNodes.length;
        setNodes(laidNodes);
        setEdges(laidEdges);
        if (needsFit) setLayoutVersion((v) => v + 1);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setBusy(false);
        setLayoutError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
    // fitKey is derived from the other dependencies; it only decides whether to refit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arch, activeLayers]);


  // Decorate the laid-out graph with trace state without re-running the layout.
  const trace = arch?.traces?.find((t) => t.id === traceId);
  const { shownNodes, shownEdges } = useMemo(() => {
    const current = trace?.steps[traceStep];
    if (!trace || !current) return { shownNodes: nodes, shownEdges: edges };
    const done = new Set<string>();
    const touched = new Set<string>();
    let active = '';
    trace.steps.forEach((st, i) => {
      const key = `${st.from}->${st.to}`;
      if (i <= traceStep) {
        touched.add(st.from);
        touched.add(st.to);
        if (i < traceStep) done.add(key);
        else active = key;
      }
    });
    const activeNodes = new Set([current.from, current.to]);
    return {
      shownNodes: nodes.map((n) =>
        n.type !== 'infra'
          ? n
          : { ...n, className: activeNodes.has(n.id) ? 'trace-active' : touched.has(n.id) ? 'trace-done' : 'trace-dim' },
      ),
      shownEdges: edges.map((e) => {
        const key = `${e.source}->${e.target}`;
        const cls = key === active ? 'trace-active' : done.has(key) ? 'trace-done' : 'trace-dim';
        return { ...e, className: cls, animated: key === active };
      }),
    };
  }, [nodes, edges, trace, traceStep]);

  const onNodeClick: NodeMouseHandler = (_, node) => select(node.id);

  return (
    <div className="canvas">
      {busy && <div className="canvas-busy">layout…</div>}
      {layoutError && <div className="canvas-busy error">Layout failed: {layoutError}</div>}
      {isDraft && !arch && (
        <div className="canvas-empty">Fix the errors in the editor to see the diagram.</div>
      )}
      <TraceBar />
      <ReactFlow
        // Remount per layout so the built-in fitView runs on the fresh node set.
        key={layoutVersion}
        fitView
        fitViewOptions={{ padding: 0.08 }}
        nodes={shownNodes}
        edges={shownEdges}
        nodeTypes={nodeTypes}
        onNodeClick={onNodeClick}
        onPaneClick={() => select(null)}
        nodesConnectable={false}
        elementsSelectable
        minZoom={0.1}
        proOptions={{ hideAttribution: true }}
        colorMode="dark"
      >
        <Background gap={24} size={1} />
        <Controls showInteractive={false} />
        {/* The canvas is narrow next to the editor; the minimap would cover the diagram. */}
        {!(isDraft && editorOpen) && <MiniMap position="top-right" pannable zoomable nodeStrokeWidth={2} />}
      </ReactFlow>
    </div>
  );
}
