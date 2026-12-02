import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_NODE_LAYER, type LayerId, type NodeType } from '@atlas/shared';
import { NODE_ICONS } from '../../ui/NodeIcon';
import type { DrawElement } from './types';

/** Canvas and exported files need concrete colours, so layers get fixed hex values here. */
export const LAYER_HEX: Record<LayerId, string> = {
  physical: '#64748b',
  network: '#2563eb',
  compute: '#7c3aed',
  services: '#0d9488',
  data: '#d97706',
  platform: '#db2777',
};

export function defaultIconColor(type: NodeType): string {
  return LAYER_HEX[DEFAULT_NODE_LAYER[type]];
}

/** Standalone SVG markup of a node type's icon, stroked in `color`. */
export function iconSvgMarkup(type: NodeType, color: string, size = 24): string {
  const Icon = NODE_ICONS[type];
  return renderToStaticMarkup(createElement(Icon, { size, color, strokeWidth: 2 }));
}

const images = new Map<string, HTMLImageElement>();
const listeners = new Set<() => void>();

function keyOf(type: NodeType, color: string): string {
  return `${type}|${color}`;
}

/**
 * The icon as an image for canvas drawing. Returns null until it has loaded; subscribers
 * are told when any icon finishes so the scene can redraw.
 */
export function getIconImage(type: NodeType, color: string): HTMLImageElement | null {
  const key = keyOf(type, color);
  const cached = images.get(key);
  if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  const img = new Image();
  img.onload = () => listeners.forEach((fn) => fn());
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconSvgMarkup(type, color, 48))}`;
  images.set(key, img);
  return null;
}

export function onIconsLoaded(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Resolves once every icon the elements use is ready to draw (for PNG export). */
export async function preloadIcons(elements: DrawElement[]): Promise<void> {
  const pending = elements
    .filter((el) => el.type === 'icon' && el.nodeType)
    .map((el) => {
      getIconImage(el.nodeType!, el.iconColor ?? defaultIconColor(el.nodeType!));
      const img = images.get(keyOf(el.nodeType!, el.iconColor ?? defaultIconColor(el.nodeType!)))!;
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      });
    });
  await Promise.all(pending);
}
