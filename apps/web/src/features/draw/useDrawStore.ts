import { create } from 'zustand';
import { getElementBounds, getShapeAnchors, isShapeElement } from './geometry';
import type {
  AlignMode,
  ArrowRouting,
  DistributeAxis,
  DrawDoc,
  DrawElement,
  DrawStyleDefaults,
  ToolType,
  Viewport,
} from './types';

/** Before multi-diagram support: one diagram and its preferences under one key. */
const LEGACY_KEY = 'atlas-draw-state-v1';
const LIBRARY_KEY = 'atlas-draw-library-v1';
const PREFS_KEY = 'atlas-draw-prefs-v1';
const HISTORY_LIMIT = 50;
const PASTE_OFFSET = 20;

export type DrawTheme = 'dark' | 'light';

interface Prefs {
  gridEnabled: boolean;
  snapToGrid: boolean;
  sketchMode: boolean;
}

interface Library {
  activeId: string;
  docs: DrawDoc[];
}

export function newId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${rand}`;
}

function blankDoc(title = 'Untitled diagram'): DrawDoc {
  return { id: newId('doc'), title, elements: [], updatedAt: Date.now(), cloudId: null };
}

function readJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the diagram stays in memory for this session.
  }
}

/** Library from storage; the single pre-library diagram becomes its first document. */
function loadLibrary(): Library {
  const lib = readJson<Library>(LIBRARY_KEY);
  if (lib && Array.isArray(lib.docs) && lib.docs.length > 0) {
    const activeId = lib.docs.some((d) => d.id === lib.activeId) ? lib.activeId : lib.docs[0].id;
    return { activeId, docs: lib.docs };
  }
  const legacy = readJson<{ title?: string; elements?: DrawElement[] }>(LEGACY_KEY);
  const first = blankDoc(legacy?.title || 'Untitled diagram');
  if (legacy?.elements?.length) first.elements = legacy.elements;
  return { activeId: first.id, docs: [first] };
}

function loadPrefs(): Prefs {
  const prefs = readJson<Partial<Prefs>>(PREFS_KEY) ?? readJson<Partial<Prefs>>(LEGACY_KEY) ?? {};
  return {
    gridEnabled: prefs.gridEnabled ?? true,
    snapToGrid: prefs.snapToGrid ?? false,
    sketchMode: prefs.sketchMode ?? true,
  };
}

export function themeStyleDefaults(theme: DrawTheme): Pick<DrawStyleDefaults, 'strokeColor' | 'fillColor'> {
  return theme === 'light'
    ? { strokeColor: '#171717', fillColor: '#f5f5f5' }
    : { strokeColor: '#e5e5e5', fillColor: '#262626' };
}

function syncBoundConnectors(elements: DrawElement[]): DrawElement[] {
  const byId = new Map(elements.map((el) => [el.id, el]));
  return elements.map((el) => {
    if (el.type !== 'arrow' && el.type !== 'line') return el;
    if (!el.startBinding && !el.endBinding) return el;

    const pts = el.points ? [...el.points] : [{ x: el.x, y: el.y }, { x: el.x + el.width, y: el.y + el.height }];
    let changed = false;

    if (el.startBinding) {
      const target = byId.get(el.startBinding.elementId);
      if (target && isShapeElement(target)) {
        pts[0] = getShapeAnchors(target)[el.startBinding.side];
        changed = true;
      }
    }
    if (el.endBinding) {
      const target = byId.get(el.endBinding.elementId);
      if (target && isShapeElement(target)) {
        pts[pts.length - 1] = getShapeAnchors(target)[el.endBinding.side];
        changed = true;
      }
    }

    if (!changed) return el;
    return {
      ...el,
      x: pts[0].x,
      y: pts[0].y,
      width: pts[pts.length - 1].x - pts[0].x,
      height: pts[pts.length - 1].y - pts[0].y,
      points: pts,
    };
  });
}

/** Moves an element by (dx, dy), including every point of lines and strokes. */
export function translateElement(el: DrawElement, dx: number, dy: number): DrawElement {
  return {
    ...el,
    x: el.x + dx,
    y: el.y + dy,
    points: el.points?.map((p) => ({ x: p.x + dx, y: p.y + dy })),
  };
}

const isConnector = (el: DrawElement) => el.type === 'arrow' || el.type === 'line';

/**
 * Copies of `source` with fresh ids, offset by (dx, dy). Groups get new ids; a connector
 * keeps its binding only when the shape it is bound to is copied with it.
 */
export function cloneElements(source: DrawElement[], dx: number, dy: number): DrawElement[] {
  const idMap = new Map(source.map((el) => [el.id, newId(el.type)]));
  const groupMap = new Map<string, string>();
  return source.map((el) => {
    const copy = translateElement(el, dx, dy);
    copy.id = idMap.get(el.id)!;
    copy.seed = Math.floor(Math.random() * 2 ** 31);
    if (el.groupId) {
      if (!groupMap.has(el.groupId)) groupMap.set(el.groupId, newId('grp'));
      copy.groupId = groupMap.get(el.groupId);
    }
    const rebind = (b: DrawElement['startBinding']) =>
      b && idMap.has(b.elementId) ? { ...b, elementId: idMap.get(b.elementId)! } : null;
    if (isConnector(el)) {
      copy.startBinding = rebind(el.startBinding);
      copy.endBinding = rebind(el.endBinding);
    }
    return copy;
  });
}

/** New positions for aligning the selection's bounding boxes to one edge or centre line. */
export function alignElements(elements: DrawElement[], ids: string[], mode: AlignMode): DrawElement[] {
  const picked = elements.filter((el) => ids.includes(el.id) && !isConnector(el));
  if (picked.length < 2) return elements;
  const boxes = picked.map((el) => ({ el, b: getElementBounds(el) }));
  const minX = Math.min(...boxes.map(({ b }) => b.x));
  const maxX = Math.max(...boxes.map(({ b }) => b.x + b.width));
  const minY = Math.min(...boxes.map(({ b }) => b.y));
  const maxY = Math.max(...boxes.map(({ b }) => b.y + b.height));
  const moves = new Map<string, { dx: number; dy: number }>();
  for (const { el, b } of boxes) {
    let dx = 0;
    let dy = 0;
    if (mode === 'left') dx = minX - b.x;
    else if (mode === 'right') dx = maxX - (b.x + b.width);
    else if (mode === 'center') dx = (minX + maxX) / 2 - (b.x + b.width / 2);
    else if (mode === 'top') dy = minY - b.y;
    else if (mode === 'bottom') dy = maxY - (b.y + b.height);
    else dy = (minY + maxY) / 2 - (b.y + b.height / 2);
    moves.set(el.id, { dx, dy });
  }
  return elements.map((el) => {
    const m = moves.get(el.id);
    return m ? translateElement(el, m.dx, m.dy) : el;
  });
}

/** Equal gaps between the selection's boxes along one axis; the outer two stay put. */
export function distributeElements(elements: DrawElement[], ids: string[], axis: DistributeAxis): DrawElement[] {
  const picked = elements.filter((el) => ids.includes(el.id) && !isConnector(el));
  if (picked.length < 3) return elements;
  const horizontal = axis === 'horizontal';
  const boxes = picked
    .map((el) => ({ el, b: getElementBounds(el) }))
    .sort((a, b) => (horizontal ? a.b.x - b.b.x : a.b.y - b.b.y));
  const start = horizontal ? boxes[0].b.x : boxes[0].b.y;
  const last = boxes[boxes.length - 1].b;
  const end = horizontal ? last.x + last.width : last.y + last.height;
  const sizes = boxes.reduce((sum, { b }) => sum + (horizontal ? b.width : b.height), 0);
  const gap = (end - start - sizes) / (boxes.length - 1);
  const moves = new Map<string, number>();
  let cursor = start;
  for (const { el, b } of boxes) {
    moves.set(el.id, cursor - (horizontal ? b.x : b.y));
    cursor += (horizontal ? b.width : b.height) + gap;
  }
  return elements.map((el) => {
    const d = moves.get(el.id);
    if (d === undefined) return el;
    return horizontal ? translateElement(el, d, 0) : translateElement(el, 0, d);
  });
}

interface DrawStore {
  docs: DrawDoc[];
  activeDocId: string;
  diagramTitle: string;
  elements: DrawElement[];
  selectedIds: string[];
  activeTool: ToolType;
  viewport: Viewport;
  gridEnabled: boolean;
  snapToGrid: boolean;
  sketchMode: boolean;
  styleDefaults: DrawStyleDefaults;
  past: DrawElement[][];
  future: DrawElement[][];
  clipboard: DrawElement[];
  pasteCount: number;

  setDiagramTitle: (title: string) => void;
  setActiveTool: (tool: ToolType) => void;
  setViewport: (viewport: Partial<Viewport>) => void;
  toggleGrid: () => void;
  toggleSnapToGrid: () => void;
  toggleSketchMode: () => void;
  applyThemeDefaults: (theme: DrawTheme) => void;
  setStyleDefaults: (patch: Partial<DrawStyleDefaults>) => void;
  setDefaultRouting: (routing: ArrowRouting) => void;

  setSelectedIds: (ids: string[]) => void;
  selectAll: () => void;
  addElement: (el: DrawElement, recordHistory?: boolean) => void;
  updateElements: (updater: (elements: DrawElement[]) => DrawElement[], recordHistory?: boolean) => void;
  updateSelectedStyle: (patch: Partial<DrawElement>) => void;
  deleteSelected: () => void;
  bringToFront: () => void;
  sendToBack: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  clearCanvas: () => void;

  copySelected: () => void;
  cutSelected: () => void;
  paste: () => void;
  duplicateSelected: () => void;
  nudgeSelected: (dx: number, dy: number) => void;
  alignSelected: (mode: AlignMode) => void;
  distributeSelected: (axis: DistributeAxis) => void;

  newDiagram: (title?: string) => void;
  openDoc: (id: string) => void;
  deleteDoc: (id: string) => void;
  duplicateDoc: (id: string) => void;
  /** Opens a drawing from the account, reusing the local copy linked to it if there is one. */
  openCloudDrawing: (cloud: { id: string; title: string; elements: DrawElement[]; updatedAt: string }) => void;
  linkCloud: (docId: string, cloudId: string | null) => void;

  pushHistory: (snapshot?: DrawElement[]) => void;
  undo: () => void;
  redo: () => void;
}

const library = loadLibrary();
const prefs = loadPrefs();
const initialDoc = library.docs.find((d) => d.id === library.activeId)!;

function persistLibrary(docs: DrawDoc[], activeId: string) {
  writeJson(LIBRARY_KEY, { activeId, docs } satisfies Library);
}

function persistPrefs(p: Prefs) {
  writeJson(PREFS_KEY, p);
}

export const useDrawStore = create<DrawStore>((set, get) => {
  /** Writes the active document's elements/title into the library and storage. */
  const commitDoc = (patch: { elements?: DrawElement[]; title?: string }) => {
    const s = get();
    const docs = s.docs.map((d) =>
      d.id === s.activeDocId
        ? {
            ...d,
            ...(patch.elements ? { elements: patch.elements } : {}),
            ...(patch.title !== undefined ? { title: patch.title } : {}),
            updatedAt: Date.now(),
          }
        : d,
    );
    persistLibrary(docs, s.activeDocId);
    return docs;
  };

  const setElements = (elements: DrawElement[], recordHistory: boolean, extra: Partial<DrawStore> = {}) => {
    const s = get();
    const past = recordHistory ? [...s.past.slice(-(HISTORY_LIMIT - 1)), s.elements] : s.past;
    const docs = commitDoc({ elements });
    set({ elements, docs, past, future: recordHistory ? [] : s.future, ...extra });
  };

  const switchTo = (doc: DrawDoc, docs: DrawDoc[]) => {
    persistLibrary(docs, doc.id);
    set({
      docs,
      activeDocId: doc.id,
      diagramTitle: doc.title,
      elements: doc.elements,
      selectedIds: [],
      past: [],
      future: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      activeTool: 'select',
    });
  };

  const prefsOf = (s: DrawStore): Prefs => ({
    gridEnabled: s.gridEnabled,
    snapToGrid: s.snapToGrid,
    sketchMode: s.sketchMode,
  });

  return {
    docs: library.docs,
    activeDocId: library.activeId,
    diagramTitle: initialDoc.title,
    elements: initialDoc.elements,
    selectedIds: [],
    activeTool: 'select',
    viewport: { x: 0, y: 0, zoom: 1 },
    ...prefs,
    styleDefaults: {
      ...themeStyleDefaults('light'),
      fillStyle: 'hachure',
      strokeWidth: 2,
      strokeStyle: 'solid',
      routing: 'orthogonal',
    },
    past: [],
    future: [],
    clipboard: [],
    pasteCount: 0,

    setDiagramTitle: (diagramTitle) => {
      const docs = commitDoc({ title: diagramTitle });
      set({ diagramTitle, docs });
    },

    setActiveTool: (activeTool) => set({ activeTool }),
    setViewport: (patch) => set((s) => ({ viewport: { ...s.viewport, ...patch } })),

    toggleGrid: () => {
      set((s) => ({ gridEnabled: !s.gridEnabled }));
      persistPrefs(prefsOf(get()));
    },
    toggleSnapToGrid: () => {
      set((s) => ({ snapToGrid: !s.snapToGrid }));
      persistPrefs(prefsOf(get()));
    },
    toggleSketchMode: () => {
      set((s) => ({ sketchMode: !s.sketchMode }));
      persistPrefs(prefsOf(get()));
    },

    applyThemeDefaults: (theme) =>
      set((s) => ({ styleDefaults: { ...s.styleDefaults, ...themeStyleDefaults(theme) } })),
    setStyleDefaults: (patch) => set((s) => ({ styleDefaults: { ...s.styleDefaults, ...patch } })),
    setDefaultRouting: (routing) => set((s) => ({ styleDefaults: { ...s.styleDefaults, routing } })),

    setSelectedIds: (selectedIds) => set({ selectedIds }),
    selectAll: () => set((s) => ({ selectedIds: s.elements.map((el) => el.id), activeTool: 'select' })),

    pushHistory: (snapshot) =>
      set((s) => ({ past: [...s.past.slice(-(HISTORY_LIMIT - 1)), snapshot ?? s.elements], future: [] })),

    addElement: (el, recordHistory = true) => setElements([...get().elements, el], recordHistory),

    updateElements: (updater, recordHistory = false) =>
      setElements(syncBoundConnectors(updater(get().elements)), recordHistory),

    updateSelectedStyle: (patch) => {
      const s = get();
      if (s.selectedIds.length === 0) return;
      s.updateElements((els) => els.map((el) => (s.selectedIds.includes(el.id) ? { ...el, ...patch } : el)), true);
    },

    deleteSelected: () => {
      const s = get();
      if (s.selectedIds.length === 0) return;
      // Connectors bound to a deleted shape lose that binding instead of pointing at nothing.
      const gone = new Set(s.selectedIds);
      s.updateElements(
        (els) =>
          els
            .filter((el) => !gone.has(el.id))
            .map((el) =>
              isConnector(el) &&
              ((el.startBinding && gone.has(el.startBinding.elementId)) || (el.endBinding && gone.has(el.endBinding.elementId)))
                ? {
                    ...el,
                    startBinding: el.startBinding && gone.has(el.startBinding.elementId) ? null : el.startBinding,
                    endBinding: el.endBinding && gone.has(el.endBinding.elementId) ? null : el.endBinding,
                  }
                : el,
            ),
        true,
      );
      set({ selectedIds: [] });
    },

    bringToFront: () => {
      const s = get();
      if (s.selectedIds.length === 0) return;
      s.updateElements((els) => [
        ...els.filter((el) => !s.selectedIds.includes(el.id)),
        ...els.filter((el) => s.selectedIds.includes(el.id)),
      ], true);
    },

    sendToBack: () => {
      const s = get();
      if (s.selectedIds.length === 0) return;
      s.updateElements((els) => [
        ...els.filter((el) => s.selectedIds.includes(el.id)),
        ...els.filter((el) => !s.selectedIds.includes(el.id)),
      ], true);
    },

    groupSelected: () => {
      const s = get();
      if (s.selectedIds.length < 2) return;
      const groupId = newId('grp');
      s.updateElements((els) => els.map((el) => (s.selectedIds.includes(el.id) ? { ...el, groupId } : el)), true);
    },

    ungroupSelected: () => {
      const s = get();
      if (s.selectedIds.length === 0) return;
      s.updateElements(
        (els) => els.map((el) => (s.selectedIds.includes(el.id) ? { ...el, groupId: undefined } : el)),
        true,
      );
    },

    clearCanvas: () => {
      const s = get();
      if (s.elements.length === 0) return;
      setElements([], true, { selectedIds: [] });
    },

    copySelected: () => {
      const s = get();
      const picked = s.elements.filter((el) => s.selectedIds.includes(el.id));
      if (picked.length === 0) return;
      set({ clipboard: picked, pasteCount: 0 });
    },

    cutSelected: () => {
      const s = get();
      s.copySelected();
      s.deleteSelected();
    },

    paste: () => {
      const s = get();
      if (s.clipboard.length === 0) return;
      const n = s.pasteCount + 1;
      const copies = cloneElements(s.clipboard, PASTE_OFFSET * n, PASTE_OFFSET * n);
      setElements(syncBoundConnectors([...s.elements, ...copies]), true, {
        selectedIds: copies.map((c) => c.id),
        pasteCount: n,
        activeTool: 'select',
      });
    },

    duplicateSelected: () => {
      const s = get();
      const picked = s.elements.filter((el) => s.selectedIds.includes(el.id));
      if (picked.length === 0) return;
      const copies = cloneElements(picked, PASTE_OFFSET, PASTE_OFFSET);
      setElements(syncBoundConnectors([...s.elements, ...copies]), true, { selectedIds: copies.map((c) => c.id) });
    },

    nudgeSelected: (dx, dy) => {
      const s = get();
      if (s.selectedIds.length === 0) return;
      const ids = new Set(s.selectedIds);
      s.updateElements((els) => els.map((el) => (ids.has(el.id) ? translateElement(el, dx, dy) : el)), true);
    },

    alignSelected: (mode) => {
      const s = get();
      s.updateElements((els) => alignElements(els, s.selectedIds, mode), true);
    },

    distributeSelected: (axis) => {
      const s = get();
      s.updateElements((els) => distributeElements(els, s.selectedIds, axis), true);
    },

    newDiagram: (title) => {
      const doc = blankDoc(title);
      switchTo(doc, [doc, ...get().docs]);
    },

    openDoc: (id) => {
      const doc = get().docs.find((d) => d.id === id);
      if (doc) switchTo(doc, get().docs);
    },

    deleteDoc: (id) => {
      const s = get();
      const rest = s.docs.filter((d) => d.id !== id);
      if (rest.length === 0) {
        const fresh = blankDoc();
        switchTo(fresh, [fresh]);
        return;
      }
      if (id === s.activeDocId) {
        switchTo(rest[0], rest);
      } else {
        persistLibrary(rest, s.activeDocId);
        set({ docs: rest });
      }
    },

    duplicateDoc: (id) => {
      const src = get().docs.find((d) => d.id === id);
      if (!src) return;
      const copy: DrawDoc = {
        ...blankDoc(`${src.title} (copy)`),
        elements: cloneElements(src.elements, 0, 0),
      };
      switchTo(copy, [copy, ...get().docs]);
    },

    openCloudDrawing: (cloud) => {
      const s = get();
      const existing = s.docs.find((d) => d.cloudId === cloud.id);
      const doc: DrawDoc = {
        id: existing?.id ?? newId('doc'),
        title: cloud.title,
        elements: cloud.elements,
        updatedAt: Date.parse(cloud.updatedAt) || Date.now(),
        cloudId: cloud.id,
      };
      const docs = existing ? s.docs.map((d) => (d.id === doc.id ? doc : d)) : [doc, ...s.docs];
      switchTo(doc, docs);
    },

    linkCloud: (docId, cloudId) => {
      const s = get();
      const docs = s.docs.map((d) => (d.id === docId ? { ...d, cloudId } : d));
      persistLibrary(docs, s.activeDocId);
      set({ docs });
    },

    undo: () => {
      const s = get();
      if (s.past.length === 0) return;
      const previous = s.past[s.past.length - 1];
      const docs = commitDoc({ elements: previous });
      set({ elements: previous, docs, past: s.past.slice(0, -1), future: [s.elements, ...s.future], selectedIds: [] });
    },

    redo: () => {
      const s = get();
      if (s.future.length === 0) return;
      const next = s.future[0];
      const docs = commitDoc({ elements: next });
      set({ elements: next, docs, past: [...s.past, s.elements], future: s.future.slice(1), selectedIds: [] });
    },
  };
});
