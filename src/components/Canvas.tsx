import { useEffect, useMemo, useState } from 'react';
import { Background, Controls, MiniMap, ReactFlow, type NodeMouseHandler } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useAtlasStore } from '../store/useAtlasStore';
import { getArchitecture } from '../architectures';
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

  const [nodes, setNodes] = useState<AtlasNode[]>([]);
  const [edges, setEdges] = useState<AtlasEdge[]>([]);
  const [busy, setBusy] = useState(false);
  const [layoutVersion, setLayoutVersion] = useState(0);

  const arch = useMemo(() => getArchitecture(architectureId), [architectureId]);

  useEffect(() => {
    if (!arch) return;
    let cancelled = false;
    setBusy(true);
    layoutGraph(filterByLayers(arch, activeLayers)).then(({ nodes, edges }) => {
      if (cancelled) return;
      setNodes(nodes);
      setEdges(edges);
      setBusy(false);
      setLayoutVersion((v) => v + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [arch, activeLayers]);


  // Decorate the laid-out graph with trace state without re-running the layout.
  const trace = arch?.traces?.find((t) => t.id === traceId);
  const { shownNodes, shownEdges } = useMemo(() => {
    if (!trace) return { shownNodes: nodes, shownEdges: edges };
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
    const activeNodes = new Set([trace.steps[traceStep].from, trace.steps[traceStep].to]);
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
        <MiniMap position="top-right" pannable zoomable nodeStrokeWidth={2} />
      </ReactFlow>
    </div>
  );
}
