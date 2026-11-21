import { create } from 'zustand';
import type { LayerId } from '../dsl/types';
import { architectures } from '../architectures';

interface AtlasState {
  architectureId: string;
  activeLayers: Set<LayerId>;
  /** Selected node or group id. */
  selectedId: string | null;
  setArchitecture: (id: string) => void;
  toggleLayer: (layer: LayerId) => void;
  setAllLayers: (on: boolean) => void;
  select: (id: string | null) => void;
  /** Request tracing. */
  traceId: string | null;
  traceStep: number;
  tracePlaying: boolean;
  startTrace: (id: string) => void;
  stopTrace: () => void;
  setTraceStep: (step: number) => void;
  setTracePlaying: (playing: boolean) => void;
}

const first = architectures[0];

export const useAtlasStore = create<AtlasState>((set, get) => ({
  architectureId: first.id,
  activeLayers: new Set(first.layers),
  selectedId: null,
  traceId: null,
  traceStep: 0,
  tracePlaying: false,

  setArchitecture: (id) => {
    const arch = architectures.find((a) => a.id === id);
    if (!arch) return;
    set({
      architectureId: id,
      activeLayers: new Set(arch.layers),
      selectedId: null,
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

  setAllLayers: (on) => {
    const arch = architectures.find((a) => a.id === get().architectureId);
    set({ activeLayers: on && arch ? new Set(arch.layers) : new Set() });
  },

  select: (id) => set({ selectedId: id }),

  startTrace: (id) => set({ traceId: id, traceStep: 0, tracePlaying: true, selectedId: null }),
  stopTrace: () => set({ traceId: null, traceStep: 0, tracePlaying: false }),
  setTraceStep: (step) => set({ traceStep: step }),
  setTracePlaying: (playing) => set({ tracePlaying: playing }),
}));
