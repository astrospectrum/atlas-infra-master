import rough from 'roughjs';
import { getConnectorEndpoints, getConnectorPathPoints, getElementBounds, normalizeBounds } from './geometry';
import { defaultIconColor, iconSvgMarkup, preloadIcons } from './iconAssets';
import { adaptToTheme, renderElement, SCENE_COLORS, type DrawTheme } from './renderer';
import type { DrawElement, Point } from './types';

const SVG_NS = 'http://www.w3.org/2000/svg';
const FONT_STACK = 'Geist, ui-sans-serif, system-ui, sans-serif';

function fileName(title: string, ext: string): string {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `${base || 'diagram'}.${ext}`;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function getSceneBoundingBox(elements: DrawElement[]) {
  if (elements.length === 0) {
    return { minX: 0, minY: 0, width: 800, height: 600 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const b = getElementBounds(el);
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.width > maxX) maxX = b.x + b.width;
    if (b.y + b.height > maxY) maxY = b.y + b.height;
  }
  const pad = 40;
  return {
    minX: minX - pad,
    minY: minY - pad,
    width: Math.max(maxX - minX + pad * 2, 200),
    height: Math.max(maxY - minY + pad * 2, 200),
  };
}

export async function exportToPng(
  elements: DrawElement[],
  title: string,
  sketchMode: boolean,
  theme: DrawTheme = 'light',
) {
  await preloadIcons(elements);
  const box = getSceneBoundingBox(elements);
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = box.width * scale;
  canvas.height = box.height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);
  ctx.fillStyle = SCENE_COLORS[theme].bg;
  ctx.fillRect(0, 0, box.width, box.height);
  ctx.translate(-box.minX, -box.minY);

  const rc = rough.canvas(canvas);
  for (const el of elements) {
    renderElement(ctx, rc, el, sketchMode, theme);
  }

  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, fileName(title, 'png'));
  }, 'image/png');
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function svgText(el: DrawElement, cx: number, cy: number, fontSize: number, background?: string): SVGElement[] {
  if (!el.text) return [];
  const lines = el.text.split('\n');
  const lineHeight = fontSize * 1.3;
  const startY = cy - ((lines.length - 1) * lineHeight) / 2;
  const out: SVGElement[] = [];
  if (background) {
    const maxChars = Math.max(...lines.map((l) => l.length), 2);
    const w = maxChars * fontSize * 0.56 + 12;
    const h = lines.length * lineHeight + 6;
    out.push(svgEl('rect', { x: cx - w / 2, y: cy - h / 2, width: w, height: h, fill: background }));
  }
  const text = svgEl('text', {
    'font-family': FONT_STACK,
    'font-size': fontSize,
    'font-weight': 500,
    fill: el.strokeColor,
    'text-anchor': 'middle',
    'dominant-baseline': 'middle',
  });
  lines.forEach((line, i) => {
    const tspan = svgEl('tspan', { x: cx, y: startY + i * lineHeight });
    tspan.textContent = line;
    text.appendChild(tspan);
  });
  out.push(text);
  return out;
}

function arrowheadPath(from: Point, to: Point, strokeWidth: number): string {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const len = Math.max(10, strokeWidth * 4);
  const a = { x: to.x - len * Math.cos(angle - Math.PI / 6), y: to.y - len * Math.sin(angle - Math.PI / 6) };
  const b = { x: to.x - len * Math.cos(angle + Math.PI / 6), y: to.y - len * Math.sin(angle + Math.PI / 6) };
  return `M ${a.x} ${a.y} L ${to.x} ${to.y} L ${b.x} ${b.y}`;
}

export async function exportToSvg(
  elements: DrawElement[],
  title: string,
  sketchMode: boolean,
  theme: DrawTheme = 'light',
) {
  const box = getSceneBoundingBox(elements);
  const colors = SCENE_COLORS[theme];
  const svg = svgEl('svg', {
    xmlns: SVG_NS,
    viewBox: `${box.minX} ${box.minY} ${box.width} ${box.height}`,
    width: box.width,
    height: box.height,
  });
  svg.appendChild(svgEl('rect', { x: box.minX, y: box.minY, width: box.width, height: box.height, fill: colors.bg }));

  const rs = rough.svg(svg);
  for (const original of elements) {
    const el = adaptToTheme(original, theme);
    const dash =
      el.strokeStyle === 'dashed'
        ? [el.strokeWidth * 4, el.strokeWidth * 3]
        : el.strokeStyle === 'dotted'
          ? [el.strokeWidth * 1.2, el.strokeWidth * 2.5]
          : undefined;
    const opts = {
      seed: el.seed,
      roughness: sketchMode ? 1.5 : 0,
      bowing: sketchMode ? 1.2 : 0,
      stroke: el.strokeColor,
      strokeWidth: el.strokeWidth,
      strokeLineDash: dash,
      fill: el.fillStyle === 'none' ? undefined : el.fillColor,
      fillStyle: el.fillStyle === 'solid' ? 'solid' : 'hachure',
      fillWeight: el.strokeWidth * 0.6,
      hachureGap: 6,
    };
    const { x, y, width, height } = normalizeBounds(el);
    const cx = x + width / 2;
    const cy = y + height / 2;
    const fontSize = el.fontSize ?? 15;
    const append = (nodes: SVGElement[]) => nodes.forEach((n) => svg.appendChild(n));

    if (el.type === 'rectangle') {
      svg.appendChild(rs.rectangle(x, y, width, height, opts));
      append(svgText(el, cx, cy, fontSize));
    } else if (el.type === 'ellipse') {
      svg.appendChild(rs.ellipse(cx, cy, width, height, opts));
      append(svgText(el, cx, cy, fontSize));
    } else if (el.type === 'diamond') {
      svg.appendChild(rs.polygon([[cx, y], [x + width, cy], [cx, y + height], [x, cy]], opts));
      append(svgText(el, cx, cy, fontSize));
    } else if (el.type === 'cylinder') {
      const ry = Math.min(height * 0.16, 22);
      if (el.fillStyle !== 'none') {
        svg.appendChild(rs.rectangle(x, y + ry, width, Math.max(height - ry * 2, 2), { ...opts, stroke: 'transparent' }));
      }
      svg.appendChild(rs.ellipse(cx, y + ry, width, ry * 2, opts));
      svg.appendChild(rs.line(x, y + ry, x, y + height - ry, opts));
      svg.appendChild(rs.line(x + width, y + ry, x + width, y + height - ry, opts));
      svg.appendChild(rs.arc(cx, y + height - ry, width, ry * 2, 0, Math.PI, false, { ...opts, fill: undefined }));
      append(svgText(el, cx, cy + ry * 0.25, fontSize));
    } else if (el.type === 'icon') {
      if (sketchMode) {
        svg.appendChild(rs.rectangle(x, y, width, height, opts));
      } else {
        svg.appendChild(
          svgEl('rect', {
            x,
            y,
            width,
            height,
            rx: 12,
            fill: el.fillStyle === 'none' ? 'none' : el.fillColor,
            stroke: el.strokeColor,
            'stroke-width': el.strokeWidth,
            ...(dash ? { 'stroke-dasharray': dash.join(' ') } : {}),
          }),
        );
      }
      if (el.nodeType) {
        const color = el.iconColor ?? defaultIconColor(el.nodeType);
        const size = Math.max(16, Math.min(44, Math.min(width, height) * 0.3));
        const tile = size * 1.55;
        const iconCy = el.text ? y + height * 0.4 : cy;
        svg.appendChild(
          svgEl('rect', {
            x: cx - tile / 2,
            y: iconCy - tile / 2,
            width: tile,
            height: tile,
            rx: tile * 0.24,
            fill: color,
            'fill-opacity': 0.14,
          }),
        );
        const doc = new DOMParser().parseFromString(iconSvgMarkup(el.nodeType, color, size), 'image/svg+xml');
        const icon = doc.documentElement;
        icon.setAttribute('x', String(cx - size / 2));
        icon.setAttribute('y', String(iconCy - size / 2));
        svg.appendChild(document.importNode(icon, true));
      }
      append(svgText(el, cx, y + height * 0.8, el.fontSize ?? 13));
    } else if (el.type === 'arrow' || el.type === 'line') {
      const { start, end } = getConnectorEndpoints(el);
      let labelAt: Point;
      let headFrom: Point;
      if ((el.routing ?? 'straight') === 'curved') {
        const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
        const ctrl = { x: mid.x - (end.y - start.y) * 0.2, y: mid.y + (end.x - start.x) * 0.2 };
        svg.appendChild(rs.path(`M ${start.x} ${start.y} Q ${ctrl.x} ${ctrl.y} ${end.x} ${end.y}`, { ...opts, fill: undefined }));
        labelAt = { x: (start.x + 2 * ctrl.x + end.x) / 4, y: (start.y + 2 * ctrl.y + end.y) / 4 };
        headFrom = ctrl;
      } else {
        const pts = getConnectorPathPoints(el);
        svg.appendChild(rs.linearPath(pts.map((p) => [p.x, p.y] as [number, number]), { ...opts, fill: undefined }));
        const mid = Math.floor(pts.length / 2);
        labelAt =
          pts.length % 2 === 0
            ? { x: (pts[mid - 1].x + pts[mid].x) / 2, y: (pts[mid - 1].y + pts[mid].y) / 2 }
            : pts[mid];
        headFrom = pts[pts.length - 2] ?? start;
      }
      if (el.type === 'arrow') {
        svg.appendChild(
          svgEl('path', {
            d: arrowheadPath(headFrom, end, el.strokeWidth),
            fill: 'none',
            stroke: el.strokeColor,
            'stroke-width': el.strokeWidth,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          }),
        );
      }
      append(svgText(el, labelAt.x, labelAt.y, fontSize, colors.labelBg));
    } else if (el.type === 'freedraw' && el.points && el.points.length > 1) {
      const d = el.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
      svg.appendChild(
        svgEl('path', {
          d,
          fill: 'none',
          stroke: el.strokeColor,
          'stroke-width': el.strokeWidth,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          ...(dash ? { 'stroke-dasharray': dash.join(' ') } : {}),
        }),
      );
    } else if (el.type === 'text') {
      append(svgText(el, cx, cy, fontSize));
    }
  }

  const svgStr = new XMLSerializer().serializeToString(svg);
  triggerDownload(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }), fileName(title, 'svg'));
}

export function exportToJson(elements: DrawElement[], title: string) {
  const payload = JSON.stringify({ title, version: 1, elements }, null, 2);
  triggerDownload(new Blob([payload], { type: 'application/json' }), fileName(title, 'json'));
}
