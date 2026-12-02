import { useCallback, useEffect, useRef, useState } from 'react';
import type { NodeType } from '@atlas/shared';
import { useAtlasStore } from '../../store/useAtlasStore';
import { DiagramsPanel } from './components/DiagramsPanel';
import { LibraryPanel } from './components/LibraryPanel';
import { StylePanel } from './components/StylePanel';
import { TopBar } from './components/TopBar';
import { TopToolbar } from './components/TopToolbar';
import { ZoomControls } from './components/ZoomControls';
import {
  elementsInMarquee,
  findNearestAnchor,
  getElementBounds,
  hitTestElement,
  hitTestResizeHandle,
  screenToWorld,
  snapValue,
  worldToScreen,
} from './geometry';
import { onIconsLoaded } from './iconAssets';
import { LIBRARY_MIME, makeIconElement } from './library';
import { renderCanvasScene, SCENE_COLORS } from './renderer';
import { useCloudSync } from './useCloudSync';
import type { DrawElement, MarqueeBox, Point, ResizeHandle } from './types';
import { useDrawStore } from './useDrawStore';


type InteractionMode =
  | { type: 'idle' }
  | { type: 'panning'; startX: number; startY: number; origX: number; origY: number }
  | { type: 'creating'; id: string; startWorld: Point }
  | { type: 'freedraw'; id: string }
  | { type: 'moving'; startWorld: Point; snapshot: DrawElement[] }
  | {
      type: 'resizing';
      id: string;
      handle: ResizeHandle;
      origBounds: { x: number; y: number; width: number; height: number };
      snapshot: DrawElement[];
    }
  | { type: 'marquee'; box: MarqueeBox };

export default function DrawPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef<InteractionMode>({ type: 'idle' });
  const spacePressedRef = useRef(false);

  const elements = useDrawStore((s) => s.elements);
  const selectedIds = useDrawStore((s) => s.selectedIds);
  const activeTool = useDrawStore((s) => s.activeTool);
  const viewport = useDrawStore((s) => s.viewport);
  const gridEnabled = useDrawStore((s) => s.gridEnabled);
  const snapToGrid = useDrawStore((s) => s.snapToGrid);
  const sketchMode = useDrawStore((s) => s.sketchMode);
  const theme = useAtlasStore((s) => s.theme);
  const applyThemeDefaults = useDrawStore((s) => s.applyThemeDefaults);
  const styleDefaults = useDrawStore((s) => s.styleDefaults);

  const setActiveTool = useDrawStore((s) => s.setActiveTool);
  const setViewport = useDrawStore((s) => s.setViewport);
  const setSelectedIds = useDrawStore((s) => s.setSelectedIds);
  const addElement = useDrawStore((s) => s.addElement);
  const updateElements = useDrawStore((s) => s.updateElements);
  const pushHistory = useDrawStore((s) => s.pushHistory);
  const deleteSelected = useDrawStore((s) => s.deleteSelected);
  const undo = useDrawStore((s) => s.undo);
  const redo = useDrawStore((s) => s.redo);
  const copySelected = useDrawStore((s) => s.copySelected);
  const cutSelected = useDrawStore((s) => s.cutSelected);
  const paste = useDrawStore((s) => s.paste);
  const duplicateSelected = useDrawStore((s) => s.duplicateSelected);
  const selectAll = useDrawStore((s) => s.selectAll);
  const nudgeSelected = useDrawStore((s) => s.nudgeSelected);

  const sync = useCloudSync();
  const [panel, setPanel] = useState<'none' | 'library' | 'diagrams'>('none');
  const [iconTick, setIconTick] = useState(0);

  // New shapes take colours that read well on the current app theme.
  useEffect(() => {
    applyThemeDefaults(theme);
  }, [theme, applyThemeDefaults]);

  // Component icons load as images; redraw once each one is ready.
  useEffect(() => onIconsLoaded(() => setIconTick((t) => t + 1)), []);

  const [marquee, setMarquee] = useState<MarqueeBox | null>(null);
  const [hoveredAnchor, setHoveredAnchor] = useState<Point | null>(null);
  const [editing, setEditing] = useState<{
    id: string;
    value: string;
    screenX: number;
    screenY: number;
  } | null>(null);

  // Resize canvas to 100vw x 100vh with DPR
  const syncCanvasSize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
  }, []);

  useEffect(() => {
    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);
    return () => window.removeEventListener('resize', syncCanvasSize);
  }, [syncCanvasSize]);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const showAnchors = activeTool === 'arrow' || activeTool === 'line';
    renderCanvasScene(canvas, elements, selectedIds, viewport, {
      gridEnabled,
      sketchMode,
      theme,
      marquee,
      hoveredAnchor,
      showAnchors,
      editingId: editing?.id ?? null,
    });
  }, [
    elements,
    selectedIds,
    viewport,
    gridEnabled,
    sketchMode,
    theme,
    marquee,
    hoveredAnchor,
    activeTool,
    editing,
    iconTick,
  ]);

  /** Adds a component card at a screen point, or in the middle of the window. */
  const addComponent = useCallback(
    (type: NodeType, screen?: { x: number; y: number }) => {
      const at = screen ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      const world = screenToWorld(at.x, at.y, viewport);
      const el = makeIconElement(
        type,
        { x: snapValue(world.x, snapToGrid), y: snapValue(world.y, snapToGrid) },
        styleDefaults,
      );
      addElement(el, true);
      setSelectedIds([el.id]);
      setActiveTool('select');
    },
    [viewport, snapToGrid, styleDefaults, addElement, setSelectedIds, setActiveTool],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editing) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Space') {
        spacePressedRef.current = true;
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      if (mod) {
        if (key === 'z') {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
        } else if (key === 'y') {
          e.preventDefault();
          redo();
        } else if (key === 'c') {
          copySelected();
        } else if (key === 'x') {
          e.preventDefault();
          cutSelected();
        } else if (key === 'v') {
          e.preventDefault();
          paste();
        } else if (key === 'd') {
          e.preventDefault();
          duplicateSelected();
        } else if (key === 'a') {
          e.preventDefault();
          selectAll();
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        deleteSelected();
        return;
      }

      if (e.key.startsWith('Arrow')) {
        const step = e.shiftKey ? 10 : 1;
        const d = { ArrowUp: [0, -step], ArrowDown: [0, step], ArrowLeft: [-step, 0], ArrowRight: [step, 0] }[e.key];
        if (d) {
          e.preventDefault();
          nudgeSelected(d[0], d[1]);
        }
        return;
      }

      if (e.key === 'Escape') {
        setSelectedIds([]);
        setPanel('none');
        return;
      }

      if (e.altKey) return;
      if (key === 'v') setActiveTool('select');
      else if (key === 'r') setActiveTool('rectangle');
      else if (key === 'd') setActiveTool('cylinder');
      else if (key === 'm') setActiveTool('diamond');
      else if (key === 'o') setActiveTool('ellipse');
      else if (key === 'a') setActiveTool('arrow');
      else if (key === 'l') setActiveTool('line');
      else if (key === 'p') setActiveTool('freedraw');
      else if (key === 't') setActiveTool('text');
      else if (key === 'i') setPanel((p) => (p === 'library' ? 'none' : 'library'));
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spacePressedRef.current = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    editing,
    undo,
    redo,
    deleteSelected,
    setActiveTool,
    copySelected,
    cutSelected,
    paste,
    duplicateSelected,
    selectAll,
    nudgeSelected,
    setSelectedIds,
  ]);

  const commitTextEdit = () => {
    if (!editing) return;
    const trimmed = editing.value.trim();
    updateElements(
      (els) =>
        els
          .map((el) => (el.id === editing.id ? { ...el, text: trimmed } : el))
          .filter((el) => !(el.type === 'text' && !el.text)),
      true,
    );
    setEditing(null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (editing) {
      commitTextEdit();
    }

    // Middle mouse or Spacebar + drag -> Pan
    if (e.button === 1 || spacePressedRef.current) {
      modeRef.current = {
        type: 'panning',
        startX: e.clientX,
        startY: e.clientY,
        origX: viewport.x,
        origY: viewport.y,
      };
      return;
    }

    if (e.button !== 0) return;

    const world = screenToWorld(e.clientX, e.clientY, viewport);
    const sx = snapValue(world.x, snapToGrid);
    const sy = snapValue(world.y, snapToGrid);

    if (activeTool === 'select') {
      // Check resize handle on single selected element
      if (selectedIds.length === 1) {
        const sel = elements.find((el) => el.id === selectedIds[0]);
        if (sel && sel.type !== 'arrow' && sel.type !== 'line' && sel.type !== 'freedraw') {
          const bounds = getElementBounds(sel);
          const handle = hitTestResizeHandle(bounds, world, viewport.zoom);
          if (handle) {
            modeRef.current = {
              type: 'resizing',
              id: sel.id,
              handle,
              origBounds: bounds,
              snapshot: elements,
            };
            return;
          }
        }
      }

      // Hit test elements top-to-bottom
      let hit: DrawElement | null = null;
      for (let i = elements.length - 1; i >= 0; i--) {
        if (hitTestElement(elements[i], world, 8 / viewport.zoom)) {
          hit = elements[i];
          break;
        }
      }

      if (hit) {
        let nextSelected = selectedIds.includes(hit.id) ? selectedIds : [hit.id];
        if (hit.groupId && !selectedIds.includes(hit.id)) {
          nextSelected = elements.filter((el) => el.groupId === hit!.groupId).map((el) => el.id);
        }
        setSelectedIds(nextSelected);
        modeRef.current = {
          type: 'moving',
          startWorld: world,
          snapshot: elements,
        };
      } else {
        setSelectedIds([]);
        const box: MarqueeBox = { startX: world.x, startY: world.y, endX: world.x, endY: world.y };
        setMarquee(box);
        modeRef.current = { type: 'marquee', box };
      }
      return;
    }

    if (activeTool === 'text') {
      const id = `el_${Date.now()}`;
      const newEl: DrawElement = {
        id,
        type: 'text',
        x: sx - 60,
        y: sy - 16,
        width: 120,
        height: 32,
        strokeColor: styleDefaults.strokeColor,
        fillColor: 'transparent',
        fillStyle: 'none',
        strokeWidth: styleDefaults.strokeWidth,
        strokeStyle: 'solid',
        text: '',
        fontSize: 16,
        seed: Math.floor(Math.random() * 100000),
      };
      addElement(newEl, true);
      setSelectedIds([id]);
      setActiveTool('select');
      setEditing({ id, value: '', screenX: e.clientX, screenY: e.clientY });
      return;
    }

    if (activeTool === 'freedraw') {
      const id = `el_${Date.now()}`;
      const newEl: DrawElement = {
        id,
        type: 'freedraw',
        x: world.x,
        y: world.y,
        width: 0,
        height: 0,
        strokeColor: styleDefaults.strokeColor,
        fillColor: 'transparent',
        fillStyle: 'none',
        strokeWidth: styleDefaults.strokeWidth,
        strokeStyle: styleDefaults.strokeStyle,
        points: [world],
        seed: Math.floor(Math.random() * 100000),
      };
      addElement(newEl, true);
      modeRef.current = { type: 'freedraw', id };
      return;
    }

    // Shape or Connector
    const id = `el_${Date.now()}`;
    const isConnector = activeTool === 'arrow' || activeTool === 'line';
    const anchor = isConnector ? findNearestAnchor(world, elements, id, 24 / viewport.zoom) : null;
    const startPt = anchor ? anchor.point : { x: sx, y: sy };

    const newEl: DrawElement = {
      id,
      type: activeTool,
      x: startPt.x,
      y: startPt.y,
      width: 0,
      height: 0,
      strokeColor: styleDefaults.strokeColor,
      fillColor: styleDefaults.fillColor,
      fillStyle: styleDefaults.fillStyle,
      strokeWidth: styleDefaults.strokeWidth,
      strokeStyle: styleDefaults.strokeStyle,
      routing: isConnector ? styleDefaults.routing : undefined,
      points: isConnector ? [startPt, startPt] : undefined,
      startBinding: anchor?.binding ?? null,
      endBinding: null,
      seed: Math.floor(Math.random() * 100000),
    };
    addElement(newEl, true);
    setSelectedIds([id]);
    modeRef.current = { type: 'creating', id, startWorld: startPt };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const mode = modeRef.current;
    const world = screenToWorld(e.clientX, e.clientY, viewport);

    if (activeTool === 'arrow' || activeTool === 'line') {
      const anchor = findNearestAnchor(world, elements, undefined, 24 / viewport.zoom);
      setHoveredAnchor(anchor ? anchor.point : null);
    } else if (hoveredAnchor) {
      setHoveredAnchor(null);
    }

    if (mode.type === 'panning') {
      setViewport({
        x: mode.origX + (e.clientX - mode.startX),
        y: mode.origY + (e.clientY - mode.startY),
      });
      return;
    }

    if (mode.type === 'freedraw') {
      updateElements((els) =>
        els.map((el) =>
          el.id === mode.id && el.points ? { ...el, points: [...el.points, world] } : el,
        ),
      );
      return;
    }

    if (mode.type === 'creating') {
      const sx = snapValue(world.x, snapToGrid);
      const sy = snapValue(world.y, snapToGrid);
      const targetEl = elements.find((el) => el.id === mode.id);
      const isConnector = targetEl?.type === 'arrow' || targetEl?.type === 'line';

      if (isConnector) {
        const anchor = findNearestAnchor(world, elements, mode.id, 24 / viewport.zoom);
        const endPt = anchor ? anchor.point : { x: sx, y: sy };
        updateElements((els) =>
          els.map((el) =>
            el.id === mode.id
              ? {
                  ...el,
                  width: endPt.x - mode.startWorld.x,
                  height: endPt.y - mode.startWorld.y,
                  points: [mode.startWorld, endPt],
                  endBinding: anchor?.binding ?? null,
                }
              : el,
          ),
        );
      } else {
        updateElements((els) =>
          els.map((el) =>
            el.id === mode.id
              ? {
                  ...el,
                  width: sx - mode.startWorld.x,
                  height: sy - mode.startWorld.y,
                }
              : el,
          ),
        );
      }
      return;
    }

    if (mode.type === 'moving') {
      const dx = snapValue(world.x - mode.startWorld.x, snapToGrid);
      const dy = snapValue(world.y - mode.startWorld.y, snapToGrid);
      updateElements(() =>
        mode.snapshot.map((el) => {
          if (!selectedIds.includes(el.id)) return el;
          return {
            ...el,
            x: el.x + dx,
            y: el.y + dy,
            points: el.points?.map((p) => ({ x: p.x + dx, y: p.y + dy })),
          };
        }),
      );
      return;
    }

    if (mode.type === 'resizing') {
      const b = mode.origBounds;
      let { x, y, width, height } = b;
      const sx = snapValue(world.x, snapToGrid);
      const sy = snapValue(world.y, snapToGrid);

      if (mode.handle.includes('e')) width = Math.max(20, sx - b.x);
      if (mode.handle.includes('s')) height = Math.max(20, sy - b.y);
      if (mode.handle.includes('w')) {
        const nextX = Math.min(sx, b.x + b.width - 20);
        width = b.x + b.width - nextX;
        x = nextX;
      }
      if (mode.handle.includes('n')) {
        const nextY = Math.min(sy, b.y + b.height - 20);
        height = b.y + b.height - nextY;
        y = nextY;
      }

      updateElements(() =>
        mode.snapshot.map((el) => (el.id === mode.id ? { ...el, x, y, width, height } : el)),
      );
      return;
    }

    if (mode.type === 'marquee') {
      const nextBox = { ...mode.box, endX: world.x, endY: world.y };
      mode.box = nextBox;
      setMarquee(nextBox);
      setSelectedIds(elementsInMarquee(elements, nextBox));
    }
  };

  const handlePointerUp = () => {
    const mode = modeRef.current;
    if (mode.type === 'moving' || mode.type === 'resizing') {
      pushHistory(mode.snapshot);
    }
    if (mode.type === 'creating') {
      setActiveTool('select');
    }
    if (mode.type === 'marquee') {
      setMarquee(null);
    }
    modeRef.current = { type: 'idle' };
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const world = screenToWorld(e.clientX, e.clientY, viewport);
    let hit: DrawElement | null = null;
    for (let i = elements.length - 1; i >= 0; i--) {
      if (hitTestElement(elements[i], world, 8 / viewport.zoom)) {
        hit = elements[i];
        break;
      }
    }

    if (hit) {
      const b = getElementBounds(hit);
      const screen = worldToScreen(b.x + b.width / 2, b.y + b.height / 2, viewport);
      setEditing({
        id: hit.id,
        value: hit.text ?? '',
        screenX: screen.x,
        screenY: screen.y,
      });
    } else {
      const id = `el_${Date.now()}`;
      addElement(
        {
          id,
          type: 'text',
          x: world.x - 60,
          y: world.y - 16,
          width: 120,
          height: 32,
          strokeColor: styleDefaults.strokeColor,
          fillColor: 'transparent',
          fillStyle: 'none',
          strokeWidth: styleDefaults.strokeWidth,
          strokeStyle: 'solid',
          text: '',
          fontSize: 16,
          seed: Math.floor(Math.random() * 100000),
        },
        true,
      );
      setEditing({ id, value: '', screenX: e.clientX, screenY: e.clientY });
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      const nextZoom = Math.min(3, Math.max(0.2, viewport.zoom * factor));
      const worldBefore = screenToWorld(e.clientX, e.clientY, viewport);
      setViewport({
        zoom: nextZoom,
        x: e.clientX - worldBefore.x * nextZoom,
        y: e.clientY - worldBefore.y * nextZoom,
      });
    } else {
      setViewport({
        x: viewport.x - e.deltaX,
        y: viewport.y - e.deltaY,
      });
    }
  };

  return (
    <div
      className="dw-root"
      style={{ background: SCENE_COLORS[theme].bg }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(LIBRARY_MIME)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={(e) => {
        const type = e.dataTransfer.getData(LIBRARY_MIME) as NodeType;
        if (!type) return;
        e.preventDefault();
        addComponent(type, { x: e.clientX, y: e.clientY });
      }}
    >
      <TopBar
        theme={theme}
        sync={sync}
        diagramsOpen={panel === 'diagrams'}
        onToggleDiagrams={() => setPanel((p) => (p === 'diagrams' ? 'none' : 'diagrams'))}
      />
      <TopToolbar
        libraryOpen={panel === 'library'}
        onToggleLibrary={() => setPanel((p) => (p === 'library' ? 'none' : 'library'))}
      />
      {panel === 'library' && <LibraryPanel onClose={() => setPanel('none')} onAdd={(t) => addComponent(t)} />}
      {panel === 'diagrams' && <DiagramsPanel onClose={() => setPanel('none')} sync={sync} />}
      <StylePanel theme={theme} />
      <ZoomControls />

      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        style={{
          display: 'block',
          width: '100vw',
          height: '100vh',
          cursor:
            activeTool === 'select'
              ? 'default'
              : activeTool === 'text'
                ? 'text'
                : 'crosshair',
        }}
      />

      {editing && (
        <textarea
          autoFocus
          value={editing.value}
          onChange={(e) => setEditing({ ...editing, value: e.target.value })}
          onBlur={commitTextEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              commitTextEdit();
            }
            if (e.key === 'Escape') {
              setEditing(null);
            }
          }}
          className="dw-text-edit"
          style={{ left: editing.screenX - 90, top: editing.screenY - 20 }}
        />
      )}
    </div>
  );
}
