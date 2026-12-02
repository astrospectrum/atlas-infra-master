import { create } from 'zustand';
import { getShapeAnchors, isShapeElement } from './geometry';
import type {
  ArrowRouting,
  DrawElement,
  DrawStyleDefaults,
  ToolType,
  Viewport,
} from './types';

const STORAGE_KEY = 'atlas-draw-state-v1';

interface PersistedState {
  title: string;
  elements: DrawElement[];
  gridEnabled: boolean;
  snapToGrid: boolean;
  sketchMode: boolean;
  theme?: 'dark' | 'light';
}

function loadPersisted(): Partial<PersistedState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedState>;
  } catch {
    return {};
  }
}

function savePersisted(state: PersistedState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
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
        const anchors = getShapeAnchors(target);
        pts[0] = anchors[el.startBinding.side];
        changed = true;
      }
    }

    if (el.endBinding) {
      const target = byId.get(el.endBinding.elementId);
      if (target && isShapeElement(target)) {
        const anchors = getShapeAnchors(target);
        pts[pts.length - 1] = anchors[el.endBinding.side];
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

interface DrawStore {
  diagramTitle: string;
  elements: DrawElement[];
  selectedIds: string[];
  activeTool: ToolType;
  viewport: Viewport;
  gridEnabled: boolean;
  snapToGrid: boolean;
  sketchMode: boolean;
  theme: 'dark' | 'light';
  styleDefaults: DrawStyleDefaults;
  past: DrawElement[][];
  future: DrawElement[][];

  setDiagramTitle: (title: string) => void;
  setActiveTool: (tool: ToolType) => void;
  setViewport: (viewport: Partial<Viewport>) => void;
  toggleGrid: () => void;
  toggleSnapToGrid: () => void;
  toggleSketchMode: () => void;
  toggleTheme: () => void;
  setStyleDefaults: (patch: Partial<DrawStyleDefaults>) => void;
  setDefaultRouting: (routing: ArrowRouting) => void;

  setSelectedIds: (ids: string[]) => void;
  addElement: (el: DrawElement, recordHistory?: boolean) => void;
  updateElements: (
    updater: (elements: DrawElement[]) => DrawElement[],
    recordHistory?: boolean,
  ) => void;
  updateSelectedStyle: (patch: Partial<DrawElement>) => void;
  deleteSelected: () => void;
  bringToFront: () => void;
  sendToBack: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  clearCanvas: () => void;

  pushHistory: (snapshot?: DrawElement[]) => void;
  undo: () => void;
  redo: () => void;
}

const persisted = loadPersisted();
const defaultTheme = persisted.theme ?? 'light';

export const useDrawStore = create<DrawStore>((set, get) => ({
  diagramTitle: persisted.title ?? 'Untitled Architecture',
  elements: persisted.elements ?? [],
  selectedIds: [],
  activeTool: 'select',
  viewport: { x: 0, y: 0, zoom: 1 },
  gridEnabled: persisted.gridEnabled ?? true,
  snapToGrid: persisted.snapToGrid ?? false,
  sketchMode: persisted.sketchMode ?? true,
  theme: defaultTheme,
  styleDefaults: {
    strokeColor: defaultTheme === 'light' ? '#0f172a' : '#e2e8f0',
    fillColor: defaultTheme === 'light' ? '#e2e8f0' : '#1e293b',
    fillStyle: 'hachure',
    strokeWidth: 2,
    strokeStyle: 'solid',
    routing: 'orthogonal',
  },
  past: [],
  future: [],

  setDiagramTitle: (diagramTitle) => {
    set({ diagramTitle });
    const s = get();
    savePersisted({
      title: diagramTitle,
      elements: s.elements,
      gridEnabled: s.gridEnabled,
      snapToGrid: s.snapToGrid,
      sketchMode: s.sketchMode,
    });
  },

  setActiveTool: (activeTool) => set({ activeTool }),

  setViewport: (patch) =>
    set((s) => ({ viewport: { ...s.viewport, ...patch } })),

  toggleGrid: () =>
    set((s) => {
      const gridEnabled = !s.gridEnabled;
      savePersisted({
        title: s.diagramTitle,
        elements: s.elements,
        gridEnabled,
        snapToGrid: s.snapToGrid,
        sketchMode: s.sketchMode,
      });
      return { gridEnabled };
    }),

  toggleSnapToGrid: () =>
    set((s) => {
      const snapToGrid = !s.snapToGrid;
      savePersisted({
        title: s.diagramTitle,
        elements: s.elements,
        gridEnabled: s.gridEnabled,
        snapToGrid,
        sketchMode: s.sketchMode,
      });
      return { snapToGrid };
    }),

  toggleSketchMode: () =>
    set((s) => {
      const sketchMode = !s.sketchMode;
      savePersisted({
        title: s.diagramTitle,
        elements: s.elements,
        gridEnabled: s.gridEnabled,
        snapToGrid: s.snapToGrid,
        sketchMode,
        theme: s.theme,
      });
      return { sketchMode };
    }),

  toggleTheme: () =>
    set((s) => {
      const theme = s.theme === 'dark' ? 'light' : 'dark';
      const nextStroke = theme === 'light' ? '#0f172a' : '#e2e8f0';
      const nextFill = theme === 'light' ? '#e2e8f0' : '#1e293b';
      savePersisted({
        title: s.diagramTitle,
        elements: s.elements,
        gridEnabled: s.gridEnabled,
        snapToGrid: s.snapToGrid,
        sketchMode: s.sketchMode,
        theme,
      });
      return {
        theme,
        styleDefaults: { ...s.styleDefaults, strokeColor: nextStroke, fillColor: nextFill },
      };
    }),

  setStyleDefaults: (patch) =>
    set((s) => ({ styleDefaults: { ...s.styleDefaults, ...patch } })),

  setDefaultRouting: (routing) =>
    set((s) => ({ styleDefaults: { ...s.styleDefaults, routing } })),

  setSelectedIds: (selectedIds) => set({ selectedIds }),

  pushHistory: (snapshot) =>
    set((s) => ({
      past: [...s.past.slice(-49), snapshot ?? s.elements],
      future: [],
    })),

  addElement: (el, recordHistory = true) =>
    set((s) => {
      const past = recordHistory ? [...s.past.slice(-49), s.elements] : s.past;
      const elements = [...s.elements, el];
      savePersisted({
        title: s.diagramTitle,
        elements,
        gridEnabled: s.gridEnabled,
        snapToGrid: s.snapToGrid,
        sketchMode: s.sketchMode,
      });
      return { elements, past, future: recordHistory ? [] : s.future };
    }),

  updateElements: (updater, recordHistory = false) =>
    set((s) => {
      const past = recordHistory ? [...s.past.slice(-49), s.elements] : s.past;
      const elements = syncBoundConnectors(updater(s.elements));
      savePersisted({
        title: s.diagramTitle,
        elements,
        gridEnabled: s.gridEnabled,
        snapToGrid: s.snapToGrid,
        sketchMode: s.sketchMode,
      });
      return { elements, past, future: recordHistory ? [] : s.future };
    }),

  updateSelectedStyle: (patch) => {
    const s = get();
    if (s.selectedIds.length === 0) return;
    s.updateElements(
      (els) =>
        els.map((el) => (s.selectedIds.includes(el.id) ? { ...el, ...patch } : el)),
      true,
    );
  },

  deleteSelected: () => {
    const s = get();
    if (s.selectedIds.length === 0) return;
    s.updateElements(
      (els) => els.filter((el) => !s.selectedIds.includes(el.id)),
      true,
    );
    set({ selectedIds: [] });
  },

  bringToFront: () => {
    const s = get();
    if (s.selectedIds.length === 0) return;
    s.updateElements((els) => {
      const rest = els.filter((el) => !s.selectedIds.includes(el.id));
      const selected = els.filter((el) => s.selectedIds.includes(el.id));
      return [...rest, ...selected];
    }, true);
  },

  sendToBack: () => {
    const s = get();
    if (s.selectedIds.length === 0) return;
    s.updateElements((els) => {
      const selected = els.filter((el) => s.selectedIds.includes(el.id));
      const rest = els.filter((el) => !s.selectedIds.includes(el.id));
      return [...selected, ...rest];
    }, true);
  },

  groupSelected: () => {
    const s = get();
    if (s.selectedIds.length < 2) return;
    const groupId = `grp_${Date.now()}`;
    s.updateElements(
      (els) =>
        els.map((el) => (s.selectedIds.includes(el.id) ? { ...el, groupId } : el)),
      true,
    );
  },

  ungroupSelected: () => {
    const s = get();
    if (s.selectedIds.length === 0) return;
    s.updateElements(
      (els) =>
        els.map((el) =>
          s.selectedIds.includes(el.id) ? { ...el, groupId: undefined } : el,
        ),
      true,
    );
  },

  clearCanvas: () => {
    const s = get();
    if (s.elements.length === 0) return;
    s.updateElements(() => [], true);
    set({ selectedIds: [] });
  },

  undo: () =>
    set((s) => {
      if (s.past.length === 0) return s;
      const previous = s.past[s.past.length - 1];
      const newPast = s.past.slice(0, -1);
      savePersisted({
        title: s.diagramTitle,
        elements: previous,
        gridEnabled: s.gridEnabled,
        snapToGrid: s.snapToGrid,
        sketchMode: s.sketchMode,
      });
      return {
        elements: previous,
        past: newPast,
        future: [s.elements, ...s.future],
        selectedIds: [],
      };
    }),

  redo: () =>
    set((s) => {
      if (s.future.length === 0) return s;
      const next = s.future[0];
      const newFuture = s.future.slice(1);
      savePersisted({
        title: s.diagramTitle,
        elements: next,
        gridEnabled: s.gridEnabled,
        snapToGrid: s.snapToGrid,
        sketchMode: s.sketchMode,
      });
      return {
        elements: next,
        past: [...s.past, s.elements],
        future: newFuture,
        selectedIds: [],
      };
    }),
}));
