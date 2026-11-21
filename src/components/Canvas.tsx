import { useEffect, useMemo, useState } from 'react';
import { Background, Controls, MiniMap, ReactFlow, type NodeMouseHandler } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useAtlasStore } from '../store/useAtlasStore';
import { getArchitecture } from '../architectures';
import { filterByLayers } from '../layout/filter';
import { layoutGraph, type AtlasEdge, type AtlasNode } from '../layout/elk';
import { InfraNodeView } from './InfraNodeView';
import { GroupNodeView } from './GroupNodeView';

const nodeTypes = { infra: InfraNodeView, zone: GroupNodeView };

export function Canvas() {
  const architectureId = useAtlasStore((s) => s.architectureId);
  const activeLayers = useAtlasStore((s) => s.activeLayers);
  const select = useAtlasStore((s) => s.select);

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


  const onNodeClick: NodeMouseHandler = (_, node) => select(node.id);

  return (
    <div className="canvas">
      {busy && <div className="canvas-busy">layout…</div>}
      <ReactFlow
        // Remount per layout so the built-in fitView runs on the fresh node set.
        key={layoutVersion}
        fitView
        fitViewOptions={{ padding: 0.08 }}
        nodes={nodes}
        edges={edges}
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
        <MiniMap pannable zoomable nodeStrokeWidth={2} />
      </ReactFlow>
    </div>
  );
}
