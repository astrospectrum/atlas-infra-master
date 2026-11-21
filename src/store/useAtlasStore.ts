import { create } from 'zustand';
import type { Architecture, LayerId } from '../dsl/types';
import { BLANK_TEMPLATE, type Diagnostic, type ParseResult } from '../dsl/parse';
import { architectures } from '../architectures';

/** Pseudo-id of the user's own architecture in the selector. */
export const CUSTOM_ID = 'custom';
export const DRAFT_STORAGE_KEY = 'atlas.draft.v1';

interface AtlasState {
  architectureId: string;
  activeLayers: Set<LayerId>;
  /** Selected node or group id. */
  selectedId: string | null;
  setArchitecture: (id: string) => void;
  toggleLayer: (layer: LayerId) => void;
  setAllLayers: (layers: LayerId[]) => void;
  select: (id: string | null) => void;

  /** Index into the current architecture's stages (0 when it has none). */
  stageIndex: number;
  setStage: (index: number) => void;

  /** Request tracing. */
  traceId: string | null;
  traceStep: number;
  tracePlaying: boolean;
  startTrace: (id: string) => void;
  stopTrace: () => void;
  setTraceStep: (step: number) => void;
  setTracePlaying: (playing: boolean) => void;

  /** DSL editor. `draftText` is the source of truth; `draft` is its last valid parse. */
  editorOpen: boolean;
  draftText: string;
  /** Bumped only when text is replaced from outside the editor (load, import, reset). */
  draftTextRev: number;
  draft: Architecture | null;
  diagnostics: Diagnostic[];
  /** Next successful parse turns every layer on (set after loading a new document). */
  resetLayersOnParse: boolean;
  setEditorOpen: (open: boolean) => void;
  setDraftText: (text: string) => void;
  loadDraftText: (text: string) => void;
  applyParse: (result: ParseResult) => void;
}

function readStoredDraft(): string {
  try {
    return localStorage.getItem(DRAFT_STORAGE_KEY) ?? BLANK_TEMPLATE;
  } catch {
    return BLANK_TEMPLATE;
  }
}

const first = architectures[0];

export const useAtlasStore = create<AtlasState>((set, get) => ({
  architectureId: first.id,
  activeLayers: new Set(first.layers),
  selectedId: null,
  stageIndex: 0,
  traceId: null,
  traceStep: 0,
  tracePlaying: false,

  editorOpen: false,
  draftText: readStoredDraft(),
  draftTextRev: 0,
  draft: null,
  diagnostics: [],
  resetLayersOnParse: false,

  setArchitecture: (id) => {
    const arch = id === CUSTOM_ID ? get().draft : architectures.find((a) => a.id === id);
    if (id !== CUSTOM_ID && !arch) return;
    set({
      architectureId: id,
      activeLayers: new Set(arch?.layers ?? []),
      selectedId: null,
      stageIndex: 0,
      traceId: null,
      traceStep: 0,
      tracePlaying: false,
    });
  },

  toggleLayer: (layer) => {
    const next = new Set(get().activeLayers);
    if (next.has(layer)) next.delete(layer);
    else next.add(layer);
    set({ activeLayers: next });
  },

  setAllLayers: (layers) => set({ activeLayers: new Set(layers) }),

  select: (id) => set({ selectedId: id }),

  // A trace belongs to one stage's topology, so changing stage stops it.
  setStage: (index) => set({ stageIndex: index, traceId: null, traceStep: 0, tracePlaying: false }),

  startTrace: (id) => set({ traceId: id, traceStep: 0, tracePlaying: true, selectedId: null }),
  stopTrace: () => set({ traceId: null, traceStep: 0, tracePlaying: false }),
  setTraceStep: (step) => set({ traceStep: step }),
  setTracePlaying: (playing) => set({ tracePlaying: playing }),

  setEditorOpen: (open) => set({ editorOpen: open }),
  setDraftText: (text) => set({ draftText: text }),
  loadDraftText: (text) =>
    set((s) => ({ draftText: text, draftTextRev: s.draftTextRev + 1, resetLayersOnParse: true })),

  applyParse: ({ arch, diagnostics }) => {
    const s = get();
    if (!arch || JSON.stringify(arch) === JSON.stringify(s.draft)) {
      set({ diagnostics });
      return;
    }
    const patch: Partial<AtlasState> = { diagnostics, draft: arch, resetLayersOnParse: false };
    if (s.architectureId === CUSTOM_ID) {
      if (s.resetLayersOnParse) {
        patch.activeLayers = new Set(arch.layers);
      } else {
        // Keep the user's toggles for layers that still exist; show newly added layers.
        const before = new Set(s.draft?.layers ?? []);
        patch.activeLayers = new Set(arch.layers.filter((l) => !before.has(l) || s.activeLayers.has(l)));
      }
      const trace = arch.traces?.find((t) => t.id === s.traceId);
      if (s.traceId && !trace) Object.assign(patch, { traceId: null, traceStep: 0, tracePlaying: false });
      else if (trace) patch.traceStep = Math.min(s.traceStep, trace.steps.length - 1);
      const stageCount = arch.stages?.length ?? 0;
      if (s.stageIndex >= stageCount) patch.stageIndex = Math.max(0, stageCount - 1);
      const ids = new Set([...arch.nodes.map((n) => n.id), ...arch.groups.map((g) => g.id)]);
      if (s.selectedId && !ids.has(s.selectedId)) patch.selectedId = null;
    }
    set(patch);
  },
}));
