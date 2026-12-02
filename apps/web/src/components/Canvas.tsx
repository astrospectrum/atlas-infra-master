import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  applyNodeChanges,
  Background,
  MiniMap,
  ReactFlow,
  useReactFlow,
  type Connection,
  type EdgeMouseHandler,
  type FitViewOptions,
  type NodeChange,
  type NodeMouseHandler,
  type OnNodeDrag,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { toPng, toSvg } from 'html-to-image';
import {
  Download,
  HelpCircle,
  LayoutGrid,
  Map as MapIcon,
  Maximize,
  Minus,
  Plus,
  ScanSearch,
} from 'lucide-react';
import { isDraftBackedState, useAtlasStore } from '../store/useAtlasStore';
import { useStagedView } from '../store/useStagedView';
import { filterByLayers } from '../layout/filter';
import { layoutGraph, type AtlasEdge, type AtlasNode } from '../layout/elk';
import { validateConnection, type ConnectionValidation } from '../layout/connectionRules';
import { InfraNodeView } from './InfraNodeView';
import { GroupNodeView } from './GroupNodeView';
import { PALETTE_MIME, type PalettePayload } from './Palette';
import { useCanEdit } from '../store/useCanEdit';
import { addEdge, addGroup, addNode, deleteEdge, deleteItem, moveItem } from '@atlas/shared';

interface CanvasProps {
  sidebarCollapsed?: boolean;
  onExpandSidebar?: () => void;
}

/** Elements where Delete and Ctrl+Z belong to the element itself. */
function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

interface Rect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Absolute rectangles of every box (group) in the laid-out graph. */
function groupRects(nodes: AtlasNode[]): Rect[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const abs = (n: AtlasNode): { x: number; y: number } => {
    const parent = n.parentId ? byId.get(n.parentId) : undefined;
    const p = parent ? abs(parent) : { x: 0, y: 0 };
    return { x: p.x + n.position.x, y: p.y + n.position.y };
  };
  return nodes
    .filter((n) => n.type === 'zone')
    .map((n) => ({
      id: n.id,
      ...abs(n),
      w: Number(n.style?.width ?? 0),
      h: Number(n.style?.height ?? 0),
    }));
}

/** Ids of a group and everything nested in it. */
function subtree(nodes: AtlasNode[], rootId: string): Set<string> {
  const out = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const n of nodes) {
      if (n.parentId && out.has(n.parentId) && !out.has(n.id)) {
        out.add(n.id);
        grew = true;
      }
    }
  }
  return out;
}

const nodeTypes = { infra: InfraNodeView, zone: GroupNodeView };
const MINIMAP_KEY = 'atlas.minimap.v1';
const EXPORT_PAD = 48;

function readMinimapPref(): boolean {
  try {
    return localStorage.getItem(MINIMAP_KEY) !== 'off';
  } catch {
    return true;
  }
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'architecture';
}

function download(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** The neighbour whose centre lies most directly in the arrow's direction, near ones first. */
function nearestInDirection(
  from: { x: number; y: number },
  candidates: { id: string; x: number; y: number }[],
  dir: { x: number; y: number },
): string | null {
  let best: { id: string; score: number } | null = null;
  for (const c of candidates) {
    const dx = c.x - from.x;
    const dy = c.y - from.y;
    const along = dx * dir.x + dy * dir.y;
    if (along <= 1) continue;
    const across = Math.abs(dx * dir.y - dy * dir.x);
    // Prefer nodes in a 45° cone; sideways distance costs twice as much as forward distance.
    if (across > along * 1.2) continue;
    const score = along + across * 2;
    if (!best || score < best.score) best = { id: c.id, score };
  }
  return best?.id ?? null;
}
const FIT: FitViewOptions = { padding: 0.1 };
/** Matches the CSS transition on nodes while `.animating` is set. */
const MOVE_MS = 300;

export function Canvas({ sidebarCollapsed = false, onExpandSidebar }: CanvasProps) {
  const architectureId = useAtlasStore((s) => s.architectureId);
  const theme = useAtlasStore((s) => s.theme);
  const activeLayers = useAtlasStore((s) => s.activeLayers);
  const select = useAtlasStore((s) => s.select);
  const traceId = useAtlasStore((s) => s.traceId);
  const traceStep = useAtlasStore((s) => s.traceStep);
  const draftTextRev = useAtlasStore((s) => s.draftTextRev);
  const editorOpen = useAtlasStore((s) => s.editorOpen);
  const editorWidth = useAtlasStore((s) => s.editorWidth);
  const draftEditRev = useAtlasStore((s) => s.draftEditRev);
  const selectedId = useAtlasStore((s) => s.selectedId);
  const runEdit = useAtlasStore((s) => s.runEdit);
  const undo = useAtlasStore((s) => s.undo);
  const redo = useAtlasStore((s) => s.redo);
  const notice = useAtlasStore((s) => s.notice);
  const setNotice = useAtlasStore((s) => s.setNotice);
  const { fitView, zoomIn, zoomOut, screenToFlowPosition, getNodes, getInternalNode, getNodesBounds } =
    useReactFlow();
  const canvasRequest = useAtlasStore((s) => s.canvasRequest);
  const rootRef = useRef<HTMLDivElement>(null);
  const handledRequest = useRef(0);
  const [minimapOpen, setMinimapOpen] = useState(readMinimapPref);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { canEdit } = useCanEdit();

  const [nodes, setNodes] = useState<AtlasNode[]>([]);
  const manualPositions = useRef<Record<string, { x: number; y: number }>>({});
  const [edges, setEdges] = useState<AtlasEdge[]>([]);
  const [busy, setBusy] = useState(false);
  const [layoutVersion, setLayoutVersion] = useState(0);
  const [layoutError, setLayoutError] = useState<string | null>(null);
  const [animating, setAnimating] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [pendingConn, setPendingConn] = useState<{
    source: string;
    target: string;
    validation: ConnectionValidation;
  } | null>(null);
  const [violatingEdges, setViolatingEdges] = useState<Map<string, 'error' | 'warning'>>(new Map());
  const lastRemountKey = useRef('');
  const lastMoveKey = useRef('');
  const lastEditRev = useRef(0);
  /** Positions from the last layout, to snap back after a drag that changed nothing. */
  const laidOut = useRef<AtlasNode[]>([]);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const shownCount = useRef(0);
  const pendingFit = useRef(false);

  const view = useStagedView();
  const arch = view?.arch;
  const cloudArchitectures = useAtlasStore((s) => s.cloudArchitectures);
  const isDraft = isDraftBackedState({ architectureId, cloudArchitectures });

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
        const edited = !remount && !move && draftEditRev !== lastEditRev.current;
        lastRemountKey.current = remountKey;
        lastMoveKey.current = moveKey;
        lastEditRev.current = draftEditRev;
        if (remount) manualPositions.current = {};
        const positionedNodes = laidNodes.map((n) =>
          manualPositions.current[n.id] ? { ...n, position: manualPositions.current[n.id] } : n,
        );
        laidOut.current = laidNodes;
        shownCount.current = laidNodes.length;
        setLayoutError(null);
        setBusy(false);
        setNodes(positionedNodes);
        setEdges(laidEdges);
        if (remount) setLayoutVersion((v) => v + 1);
        else if (move) {
          pendingFit.current = true;
          setAnimating(true);
        } else if (edited) setAnimating(true);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setBusy(false);
        setLayoutError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arch, activeLayers]);

  // Smooth 300ms camera transition after stage/layer changes.
  useEffect(() => {
    if (!pendingFit.current) return;
    pendingFit.current = false;
    window.setTimeout(() => fitView({ ...FIT, duration: MOVE_MS }), 40);
  }, [nodes, fitView]);

  // Refit smoothly when toggling the YAML drawer or collapsing/expanding the left rail.
  const editorShown = isDraft && editorOpen;
  const firstPanelRender = useRef(true);
  useEffect(() => {
    if (firstPanelRender.current) {
      firstPanelRender.current = false;
      return;
    }
    const t = window.setTimeout(() => fitView({ ...FIT, duration: MOVE_MS }), 120);
    return () => window.clearTimeout(t);
  }, [editorShown, editorWidth, sidebarCollapsed, fitView]);

  useEffect(() => {
    if (!animating) return;
    const t = window.setTimeout(() => setAnimating(false), MOVE_MS + 120);
    return () => window.clearTimeout(t);
  }, [animating]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [notice, setNotice]);

  // --- Visual editing -------------------------------------------------------

  const flowPoint = (e: { clientX: number; clientY: number }) =>
    screenToFlowPosition({ x: e.clientX, y: e.clientY });

  /** The innermost box under a point, ignoring `exclude` (the dragged item and its contents). */
  const boxAt = useCallback(
    (point: { x: number; y: number }, exclude: Set<string> = new Set()): string | undefined => {
      const hits = groupRects(laidOut.current).filter(
        (r) =>
          !exclude.has(r.id) &&
          point.x >= r.x &&
          point.x <= r.x + r.w &&
          point.y >= r.y &&
          point.y <= r.y + r.h,
      );
      hits.sort((a, b) => a.w * a.h - b.w * b.h);
      return hits[0]?.id;
    },
    [],
  );

  const onNodesChange = useCallback((changes: NodeChange<AtlasNode>[]) => {
    const moves = changes.filter((c) => c.type === 'position');
    if (moves.length) {
      for (const m of moves) {
        if (m.type === 'position' && m.position) {
          manualPositions.current[m.id] = m.position;
        }
      }
      setNodes((nds) => applyNodeChanges(moves, nds));
    }
  }, []);

  const pointerOf = (e: MouseEvent | TouchEvent) =>
    'touches' in e ? (e.changedTouches[0] ?? e.touches[0]) : e;

  const onNodeDrag: OnNodeDrag<AtlasNode> = (e, node) => {
    setDropTarget(boxAt(flowPoint(pointerOf(e)), subtree(laidOut.current, node.id)) ?? null);
  };

  const onNodeDragStop: OnNodeDrag<AtlasNode> = (e, node) => {
    setDropTarget(null);
    if (!canEdit) return;
    const target = boxAt(flowPoint(pointerOf(e)), subtree(laidOut.current, node.id));
    const current = laidOut.current.find((n) => n.id === node.id)?.parentId;
    if (target !== current) {
      runEdit((text, ctx) => moveItem(text, ctx, node.id, target));
    }
  };

  const onDragOver = (e: DragEvent) => {
    if (!canEdit || !e.dataTransfer.types.includes(PALETTE_MIME)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    const box = boxAt(flowPoint(e)) ?? null;
    if (box !== dropTarget) setDropTarget(box);
  };

  const onDrop = (e: DragEvent) => {
    const raw = e.dataTransfer.getData(PALETTE_MIME);
    setDropTarget(null);
    if (!canEdit || !raw) return;
    e.preventDefault();
    const payload = JSON.parse(raw) as PalettePayload;
    const box = boxAt(flowPoint(e));
    runEdit((text, ctx) =>
      payload.kind === 'node'
        ? addNode(text, ctx, { type: payload.type, group: box })
        : addGroup(text, ctx, { kind: payload.groupKind, parent: box }),
    );
  };

  const onConnect = (c: Connection) => {
    if (!c.source || !c.target) return;
    const srcNode = nodes.find((n) => n.id === c.source);
    const tgtNode = nodes.find((n) => n.id === c.target);
    const srcInfra = srcNode?.type === 'infra' ? srcNode.data.node : undefined;
    const tgtInfra = tgtNode?.type === 'infra' ? tgtNode.data.node : undefined;
    const validation = validateConnection(
      c.source,
      c.target,
      srcInfra?.type ?? '',
      tgtInfra?.type ?? '',
      srcInfra?.label ?? '',
      tgtInfra?.label ?? '',
    );
    if (validation.severity !== 'ok') {
      setPendingConn({ source: c.source, target: c.target, validation });
      return;
    }
    runEdit((text, ctx) => addEdge(text, ctx, { from: c.source!, to: c.target! }));
  };

  const onEdgeClick: EdgeMouseHandler = (_, edge) => {
    if (!canEdit) return;
    setSelectedEdge(`${edge.source}->${edge.target}`);
    select(null);
  };

  // Keyboard: Delete removes the selection, Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y walk the history.
  useEffect(() => {
    if (!isDraft) return;
    const onKey = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (!canEdit || (e.key !== 'Delete' && e.key !== 'Backspace')) return;
      if (selectedEdge) {
        const [from, to] = selectedEdge.split('->');
        e.preventDefault();
        if (runEdit((text, ctx) => deleteEdge(text, ctx, from, to))) setSelectedEdge(null);
      } else if (selectedId) {
        e.preventDefault();
        runEdit((text, ctx) => deleteItem(text, ctx, selectedId));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isDraft, canEdit, selectedEdge, selectedId, runEdit, undo, redo]);

  useEffect(() => {
    if (!canEdit) setSelectedEdge(null);
  }, [canEdit]);

  // Decorate the laid-out graph with stage and trace state without re-running the layout.
  const trace = arch?.traces?.find((t) => t.id === traceId);
  const diff = view?.diff;
  const { shownNodes, shownEdges } = useMemo(() => {
    const stageClass = (id: string) =>
      diff?.newIds.has(id) ? 'stage-new' : diff?.changedIds.has(id) ? 'stage-changed' : undefined;
    const current = trace?.steps[traceStep];
    if (!trace || !current) {
      return {
        shownNodes: nodes.map((n) => ({
          ...n,
          className: n.id === dropTarget ? 'drop-target' : stageClass(n.id),
          ...(canEdit ? { draggable: true, extent: undefined } : {}),
        })),
        shownEdges: edges.map((e) =>
          `${e.source}->${e.target}` === selectedEdge
            ? { ...e, className: 'edge-selected', zIndex: 1001 }
            : e,
        ),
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
          : {
              ...n,
              className: activeNodes.has(n.id)
                ? 'trace-active'
                : touched.has(n.id)
                  ? 'trace-done'
                  : 'trace-dim',
            },
      ),
      shownEdges: edges.map((e) => {
        const key = `${e.source}->${e.target}`;
        const cls = key === active ? 'trace-active' : done.has(key) ? 'trace-done' : 'trace-dim';
        return { ...e, className: cls, animated: key === active };
      }),
    };
  }, [nodes, edges, trace, traceStep, diff, dropTarget, canEdit, selectedEdge]);

  const toggleMinimap = useCallback(() => {
    setMinimapOpen((open) => {
      try {
        localStorage.setItem(MINIMAP_KEY, open ? 'off' : 'on');
      } catch {
        // Preference only.
      }
      return !open;
    });
  }, []);

  const fitToSelection = useCallback(() => {
    if (!selectedId) return;
    fitView({ nodes: [{ id: selectedId }], duration: MOVE_MS, padding: 0.6, maxZoom: 1.4 });
  }, [selectedId, fitView]);

  const exportImage = useCallback(
    async (format: 'png' | 'svg') => {
      const viewport = rootRef.current?.querySelector<HTMLElement>('.react-flow__viewport');
      const all = getNodes();
      if (!viewport || all.length === 0) return;
      setExporting(true);
      setExportOpen(false);
      try {
        const b = getNodesBounds(all);
        const width = Math.ceil(b.width + EXPORT_PAD * 2);
        const height = Math.ceil(b.height + EXPORT_PAD * 2);
        const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg-canvas').trim() || '#ffffff';
        const options = {
          backgroundColor: bg,
          width,
          height,
          pixelRatio: 2,
          // The page's web fonts come from Google's CDN, whose stylesheet the browser will not let
          // scripts read, so html-to-image cannot embed them; skip the attempt (and its console errors).
          skipFonts: true,
          style: {
            width: `${width}px`,
            height: `${height}px`,
            transform: `translate(${EXPORT_PAD - b.x}px, ${EXPORT_PAD - b.y}px) scale(1)`,
          },
        };
        const render = format === 'png' ? toPng : toSvg;
        const dataUrl = await render(viewport, options);
        const stageSuffix = view?.stage ? `-${slugify(view.stage.label)}` : '';
        download(dataUrl, `${slugify(arch?.name ?? 'architecture')}${stageSuffix}.${format}`);
        setNotice(`Exported ${format.toUpperCase()}`);
      } catch {
        setNotice(`Could not export ${format.toUpperCase()}`);
      } finally {
        setExporting(false);
      }
    },
    [getNodes, getNodesBounds, arch, view, setNotice],
  );

  // Requests from outside the canvas (command palette, guide). A focus waits until its node is laid out.
  useEffect(() => {
    const req = canvasRequest;
    if (!req || req.nonce <= handledRequest.current) return;
    if (req.kind === 'focus-node') {
      if (!nodes.some((n) => n.id === req.id)) return;
      handledRequest.current = req.nonce;
      window.setTimeout(
        () => fitView({ nodes: [{ id: req.id }], duration: MOVE_MS, padding: 0.6, maxZoom: 1.4 }),
        60,
      );
      return;
    }
    if (nodes.length === 0) return;
    handledRequest.current = req.nonce;
    if (req.kind === 'fit-all') window.setTimeout(() => fitView({ ...FIT, duration: MOVE_MS }), 60);
    else if (req.kind === 'fit-selection') fitToSelection();
    else if (req.kind === 'export') void exportImage(req.format);
  }, [canvasRequest, nodes, fitView, fitToSelection, exportImage]);

  // Alt+Arrow walks between components; F fits the selection; M toggles the minimap.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isEditable(e.target) || e.ctrlKey || e.metaKey) return;
      if (e.altKey && e.key.startsWith('Arrow')) {
        const infra = getNodes().filter((n) => n.type === 'infra' && !n.hidden);
        if (infra.length === 0) return;
        e.preventDefault();
        const centre = (id: string) => {
          const n = getInternalNode(id);
          if (!n) return null;
          const w = n.measured.width ?? 0;
          const h = n.measured.height ?? 0;
          return { x: n.internals.positionAbsolute.x + w / 2, y: n.internals.positionAbsolute.y + h / 2 };
        };
        const current = selectedId ? centre(selectedId) : null;
        let next: string | null;
        if (!current) {
          next = infra[0].id;
        } else {
          const dirs: Record<string, { x: number; y: number }> = {
            ArrowUp: { x: 0, y: -1 },
            ArrowDown: { x: 0, y: 1 },
            ArrowLeft: { x: -1, y: 0 },
            ArrowRight: { x: 1, y: 0 },
          };
          const points = infra
            .filter((n) => n.id !== selectedId)
            .map((n) => ({ id: n.id, ...(centre(n.id) ?? { x: 0, y: 0 }) }));
          next = nearestInDirection(current, points, dirs[e.key] ?? { x: 0, y: 0 });
        }
        if (next) {
          select(next);
          setSelectedEdge(null);
          fitView({ nodes: [{ id: next }], duration: 200, padding: 0.8, maxZoom: 1.2, minZoom: 0.5 });
        }
        return;
      }
      if (e.altKey || e.shiftKey) return;
      if (e.key === 'f' || e.key === 'F') {
        if (!selectedId) return;
        e.preventDefault();
        fitToSelection();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMinimap();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [getNodes, getInternalNode, selectedId, select, fitView, fitToSelection, toggleMinimap]);

  const onNodeClick: NodeMouseHandler = (_, node) => {
    select(node.id);
    setSelectedEdge(null);
    setShortcutsOpen(false);
  };

  return (
    <div
      ref={rootRef}
      className={`canvas${animating ? ' animating' : ''}${canEdit ? ' editing' : ''}${connecting ? ' connecting' : ''}`}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropTarget(null);
      }}
    >
      {/* Collapsed sidebar re-open trigger */}
      {sidebarCollapsed && onExpandSidebar && (
        <button
          type="button"
          className="canvas-expand-rail-btn"
          onClick={onExpandSidebar}
          title="Expand workbench sidebar ([)"
          aria-label="Expand workbench sidebar"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="1.5" y="2.5" width="13" height="11" rx="2" stroke="currentColor" strokeWidth="1.3" />
            <path d="M5.5 2.5v11" stroke="currentColor" strokeWidth="1.3" />
            <path d="M8.5 6.5 10.5 8l-2 1.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Workbench</span>
          <span className="key-hint">[</span>
        </button>
      )}

      {notice && <div className="canvas-notice">{notice}</div>}
      {busy && <div className="canvas-busy">Calculating layout…</div>}
      {layoutError && <div className="canvas-busy error">Layout failed: {layoutError}</div>}
      {isDraft && !arch && (
        <div className="canvas-empty">Fix the errors in the YAML editor to render the diagram.</div>
      )}

      <ReactFlow
        key={layoutVersion}
        fitView
        fitViewOptions={FIT}
        nodes={shownNodes}
        edges={shownEdges.map((e) => {
          const key = `${e.source}->${e.target}`;
          const sev = violatingEdges.get(key);
          if (sev === 'error') {
            return { ...e, style: { ...e.style, stroke: '#FF4D00', strokeWidth: 2 } };
          }
          if (sev === 'warning') {
            return { ...e, style: { ...e.style, stroke: '#D97706', strokeWidth: 2 } };
          }
          return e;
        })}
        nodeTypes={nodeTypes}
        onNodeClick={onNodeClick}
        onPaneClick={() => {
          select(null);
          setSelectedEdge(null);
          setShortcutsOpen(false);
          setExportOpen(false);
        }}
        onNodesChange={onNodesChange}
        onNodeDrag={onNodeDrag}
        onNodeDragStop={onNodeDragStop}
        onConnect={onConnect}
        onConnectStart={() => setConnecting(true)}
        onConnectEnd={() => setConnecting(false)}
        onEdgeClick={onEdgeClick}
        nodesDraggable={true}
        nodesConnectable={canEdit}
        deleteKeyCode={null}
        elementsSelectable
        minZoom={0.1}
        proOptions={{ hideAttribution: true }}
        colorMode={theme}
      >
        <Background gap={24} size={1} color={theme === 'dark' ? 'oklch(1 0 0 / 9%)' : 'oklch(0.88 0 0)'} />
        {minimapOpen && (
          <MiniMap
            className="atlas-minimap"
            position="bottom-left"
            pannable
            zoomable
            ariaLabel="Diagram overview"
            nodeClassName={(n) => {
              const node = n as AtlasNode;
              if (node.type === 'zone') return 'minimap-zone';
              const layer = (node.data as { node?: { layer?: string } }).node?.layer ?? 'services';
              return `minimap-infra mini-${layer}${node.id === selectedId ? ' mini-selected' : ''}`;
            }}
            nodeBorderRadius={4}
          />
        )}
      </ReactFlow>

      {pendingConn && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(20, 21, 24, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 80,
          }}
          onClick={() => setPendingConn(null)}
        >
          <div
            role="dialog"
            aria-label="Connection validation"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(420px, 92vw)',
              background: 'var(--bg-surface, #fff)',
              border: `1px solid ${pendingConn.validation.severity === 'error' ? '#FF4D00' : '#D97706'}`,
              padding: '20px',
              boxShadow: '0 12px 32px rgba(0,0,0,0.16)',
            }}
          >
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 10,
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: pendingConn.validation.severity === 'error' ? '#FF4D00' : '#D97706',
                marginBottom: 6,
              }}
            >
              {pendingConn.validation.severity === 'error' ? 'CONNECTION ERROR' : 'ARCHITECTURE WARNING'}
            </div>
            <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 8, color: 'var(--text-primary)' }}>
              {pendingConn.validation.title}
            </div>
            <p style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)', margin: '0 0 16px' }}>
              {pendingConn.validation.message}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setPendingConn(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const { source, target } = pendingConn;
                  const severity = pendingConn.validation.severity as 'error' | 'warning';
                  setPendingConn(null);
                  setViolatingEdges((prev) => {
                    const next = new Map(prev);
                    next.set(`${source}->${target}`, severity);
                    return next;
                  });
                  runEdit((text, ctx) => addEdge(text, ctx, { from: source, to: target }));
                }}
              >
                Proceed Anyway
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Minimal Bottom-Right Canvas Controls: Zoom + / -, Fit View, and ? Shortcuts */}
      <div className="canvas-corner-controls" role="toolbar" aria-label="Canvas navigation">
        {shortcutsOpen && (
          <div className="shortcuts-popover" role="dialog" aria-label="Keyboard shortcuts">
            <div className="shortcuts-title">Keyboard Shortcuts</div>
            <dl className="shortcuts-list">
              <div className="shortcut-row">
                <dt className="tabular">↑ / ↓</dt>
                <dd>Step stages or trace hops</dd>
              </div>
              <div className="shortcut-row">
                <dt className="tabular">[</dt>
                <dd>Toggle left workbench</dd>
              </div>
              <div className="shortcut-row">
                <dt className="tabular">⌘K</dt>
                <dd>Command palette</dd>
              </div>
              <div className="shortcut-row">
                <dt className="tabular">⌥ + arrows</dt>
                <dd>Move between components</dd>
              </div>
              <div className="shortcut-row">
                <dt className="tabular">F</dt>
                <dd>Zoom to selection</dd>
              </div>
              <div className="shortcut-row">
                <dt className="tabular">M</dt>
                <dd>Toggle minimap</dd>
              </div>
              <div className="shortcut-row">
                <dt className="tabular">Esc</dt>
                <dd>Close detail / stop trace</dd>
              </div>
            </dl>
          </div>
        )}

        {exportOpen && (
          <div className="export-popover" role="menu" aria-label="Export diagram">
            <button type="button" role="menuitem" onClick={() => void exportImage('png')}>
              PNG image <span>2× resolution</span>
            </button>
            <button type="button" role="menuitem" onClick={() => void exportImage('svg')}>
              SVG vector <span>scales without blur</span>
            </button>
          </div>
        )}
        <div className="corner-control-group">
          <button
            type="button"
            className="corner-btn"
            onClick={() => {
              manualPositions.current = {};
              setNodes(laidOut.current);
              window.setTimeout(() => fitView({ duration: 300, padding: 0.16 }), 20);
            }}
            title="Auto-arrange layout"
            aria-label="Auto-arrange layout"
          >
            <LayoutGrid size={15} />
          </button>
          <button type="button" className="corner-btn" onClick={() => zoomOut({ duration: 200 })} title="Zoom out" aria-label="Zoom out">
            <Minus size={15} />
          </button>
          <button type="button" className="corner-btn" onClick={() => zoomIn({ duration: 200 })} title="Zoom in" aria-label="Zoom in">
            <Plus size={15} />
          </button>
          <button
            type="button"
            className="corner-btn"
            onClick={() => fitView({ ...FIT, duration: 300 })}
            title="Fit diagram to view"
            aria-label="Fit view"
          >
            <Maximize size={15} />
          </button>
          <button
            type="button"
            className="corner-btn"
            onClick={fitToSelection}
            disabled={!selectedId}
            title="Zoom to selection (F)"
            aria-label="Zoom to selection"
          >
            <ScanSearch size={15} />
          </button>
          <button
            type="button"
            className={`corner-btn${minimapOpen ? ' active' : ''}`}
            onClick={toggleMinimap}
            title="Minimap (M)"
            aria-label="Toggle minimap"
            aria-pressed={minimapOpen}
          >
            <MapIcon size={15} />
          </button>
          <button
            type="button"
            className={`corner-btn${exportOpen ? ' active' : ''}`}
            onClick={() => {
              setExportOpen((o) => !o);
              setShortcutsOpen(false);
            }}
            disabled={exporting}
            title="Export image"
            aria-label="Export image"
            aria-expanded={exportOpen}
          >
            <Download size={15} />
          </button>
          <button
            type="button"
            className={`corner-btn${shortcutsOpen ? ' active' : ''}`}
            onClick={() => {
              setShortcutsOpen((o) => !o);
              setExportOpen(false);
            }}
            title="Keyboard shortcuts"
            aria-label="Keyboard shortcuts"
            aria-expanded={shortcutsOpen}
          >
            <HelpCircle size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
