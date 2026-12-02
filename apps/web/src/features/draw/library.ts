import {
  DEFAULT_NODE_LAYER,
  LAYERS,
  NODE_TYPE_IDS,
  NODE_TYPES,
  type LayerId,
  type NodeType,
} from '@atlas/shared';
import { defaultIconColor } from './iconAssets';
import { newId } from './useDrawStore';
import type { DrawElement, DrawStyleDefaults, Point } from './types';

/** MIME type for dragging a component from the library onto the canvas. */
export const LIBRARY_MIME = 'application/x-atlas-draw-component';

export const ICON_SIZE = { width: 132, height: 104 };

export interface LibrarySection {
  layer: LayerId;
  label: string;
  types: NodeType[];
}

const ORDER: LayerId[] = ['physical', 'network', 'compute', 'services', 'data', 'platform'];

/** Every node type of the shared vocabulary, grouped by the layer it lands in by default. */
export const LIBRARY_SECTIONS: LibrarySection[] = ORDER.map((layer) => ({
  layer,
  label: LAYERS[layer].label,
  types: NODE_TYPE_IDS.filter((t) => DEFAULT_NODE_LAYER[t] === layer),
})).filter((s) => s.types.length > 0);

/** A component card centred on `center`, styled with the current defaults. */
export function makeIconElement(type: NodeType, center: Point, defaults: DrawStyleDefaults): DrawElement {
  return {
    id: newId('icon'),
    type: 'icon',
    nodeType: type,
    iconColor: defaultIconColor(type),
    text: NODE_TYPES[type].label,
    fontSize: 13,
    x: Math.round(center.x - ICON_SIZE.width / 2),
    y: Math.round(center.y - ICON_SIZE.height / 2),
    width: ICON_SIZE.width,
    height: ICON_SIZE.height,
    strokeColor: defaults.strokeColor,
    fillColor: defaults.fillColor,
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    seed: Math.floor(Math.random() * 2 ** 31),
  };
}
