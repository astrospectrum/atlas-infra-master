import { useEffect, useMemo, useRef, useState } from 'react';
import { Background, Controls, MiniMap, ReactFlow, useReactFlow, type FitViewOptions, type NodeMouseHandler } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { CUSTOM_ID, useAtlasStore } from '../store/useAtlasStore';
import { useStagedView } from '../store/useStagedView';
import { filterByLayers } from '../layout/filter';
import { layoutGraph, type AtlasEdge, type AtlasNode } from '../layout/elk';
import { InfraNodeView } from './InfraNodeView';
import { GroupNodeView } from './GroupNodeView';
import { TraceBar } from './TracePanel';
import { StageBar } from './StageBar';

const nodeTypes = { infra: InfraNodeView, zone: GroupNodeView };
const FIT: FitViewOptions = { padding: 0.08 };
/** Leave room for the stage bar so it never covers the top of the diagram. */
const FIT_WITH_STAGES: FitViewOptions = { padding: { top: '96px', bottom: '5%', left: '5%', right: '5%' } };
/** Matches the CSS transition on nodes while `.animating` is set. */
const MOVE_MS = 500;

export function Canvas() {
  const architectureId = useAtlasStore((s) => s.architectureId);
  const activeLayers = useAtlasStore((s) => s.activeLayers);
  const select = useAtlasStore((s) => s.select);
  const traceId = useAtlasStore((s) => s.traceId);
  const traceStep = useAtlasStore((s) => s.traceStep);
  const draftTextRev = useAtlasStore((s) => s.draftTextRev);
  const editorOpen = useAtlasStore((s) => s.editorOpen);
  const { fitView } = useReactFlow();

  const [nodes, setNodes] = useState<AtlasNode[]>([]);
  const [edges, setEdges] = useState<AtlasEdge[]>([]);
  const [busy, setBusy] = useState(false);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [layoutError, setLayoutError] = useState<string | null>(null);
  const [animating, setAnimating] = useState(false);
  const lastRemountKey = useRef('');
  const lastMoveKey = useRef('');
  const shownCount = useRef(0);
  const pendingFit = useRef(false);

  const view = useStagedView();
  const arch = view?.arch;
  const isDraft = architectureId === CUSTOM_ID;
  const fit = (view?.stages.length ?? 0) > 1 ? FIT_WITH_STAGES : FIT;

  // A different document remounts the canvas (instant fit). Stage and layer
  // changes keep it mounted so nodes glide to their new positions.
  // Plain edits in the editor change neither key and keep the viewport.
  const remountKey = `${architectureId}|${isDraft ? draftTextRev : ''}`;
  const moveKey = `${view?.index ?? 0}|${[...activeLayers].sort().join(',')}`;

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
        const remount = remountKey !== lastRemountKey.current || shownCount.current === 0;
        const move = !remount && moveKey !== lastMoveKey.current;
        lastRemountKey.current = remountKey;
        lastMoveKey.current = moveKey;
        shownCount.current = laidNodes.length;
        setLayoutError(null);
        setBusy(false);
        setNodes(laidNodes);
        setEdges(laidEdges);
        if (remount) setLayoutVersion((v) => v + 1);
        else if (move) {
          pendingFit.current = true;
          setAnimating(true);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setBusy(false);
        setLayoutError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
    // The keys are derived from these dependencies; they only decide how to show the result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arch, activeLayers]);

  // After React Flow has measured the moved nodes, pan and zoom to the new extent.
  useEffect(() => {
    if (!pendingFit.current) return;
    pendingFit.current = false;
    window.setTimeout(() => fitView({ ...fit, duration: MOVE_MS }), 50);
  }, [nodes, fitView, fit]);

  useEffect(() => {
    if (!animating) return;
    const t = window.setTimeout(() => setAnimating(false), MOVE_MS + 150);
    return () => window.clearTimeout(t);
  }, [animating]);

  // Decorate the laid-out graph with stage and trace state without re-running the layout.
  const trace = arch?.traces?.find((t) => t.id === traceId);
  const diff = view?.diff;
  const { shownNodes, shownEdges } = useMemo(() => {
    const stageClass = (id: string) =>
      diff?.newIds.has(id) ? 'stage-new' : diff?.changedIds.has(id) ? 'stage-changed' : undefined;
    const current = trace?.steps[traceStep];
    if (!trace || !current) {
      return {
        shownNodes: diff ? nodes.map((n) => ({ ...n, className: stageClass(n.id) })) : nodes,
        shownEdges: edges,
      };
    }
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
  }, [nodes, edges, trace, traceStep, diff]);

  const onNodeClick: NodeMouseHandler = (_, node) => select(node.id);
  const showMinimap = !(isDraft && editorOpen);

  return (
    <div className={`canvas${animating ? ' animating' : ''}${showMinimap ? ' with-minimap' : ''}`}>
      {busy && <div className="canvas-busy">layout…</div>}
      {layoutError && <div className="canvas-busy error">Layout failed: {layoutError}</div>}
      {isDraft && !arch && (
        <div className="canvas-empty">Fix the errors in the editor to see the diagram.</div>
      )}
      <StageBar />
      <TraceBar />
      <ReactFlow
        // Remount per document so the built-in fitView runs on the fresh node set.
        key={layoutVersion}
        fitView
        fitViewOptions={fit}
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
        {showMinimap && <MiniMap position="top-right" pannable zoomable nodeStrokeWidth={2} />}
      </ReactFlow>
    </div>
  );
}
