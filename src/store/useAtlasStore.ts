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
}

const first = architectures[0];

export const useAtlasStore = create<AtlasState>((set, get) => ({
  architectureId: first.id,
  activeLayers: new Set(first.layers),
  selectedId: null,

  setArchitecture: (id) => {
    const arch = architectures.find((a) => a.id === id);
    if (!arch) return;
    set({ architectureId: id, activeLayers: new Set(arch.layers), selectedId: null });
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
}));
