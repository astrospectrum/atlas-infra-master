import rough from 'roughjs';
import type { RoughCanvas } from 'roughjs/bin/canvas';
import type { Options } from 'roughjs/bin/core';
import {
  GRID_SIZE,
  getConnectorEndpoints,
  getConnectorPathPoints,
  getElementBounds,
  getResizeHandles,
  getShapeAnchors,
  isShapeElement,
  normalizeBounds,
} from './geometry';
import { defaultIconColor, getIconImage } from './iconAssets';
import type { DrawElement, MarqueeBox, Point, StrokeStyle, Viewport } from './types';

export type DrawTheme = 'dark' | 'light';

/** Canvas colours that follow the app's light/dark tokens. */
export const SCENE_COLORS: Record<DrawTheme, { bg: string; grid: string; accent: string; handleFill: string; labelBg: string }> = {
  light: { bg: '#fafafa', grid: 'rgba(115, 115, 115, 0.28)', accent: '#2563eb', handleFill: '#ffffff', labelBg: 'rgba(250, 250, 250, 0.94)' },
  dark: { bg: '#0a0a0a', grid: 'rgba(163, 163, 163, 0.22)', accent: '#60a5fa', handleFill: '#171717', labelBg: 'rgba(10, 10, 10, 0.9)' },
};

const FONT_STACK = 'Geist, ui-sans-serif, system-ui, sans-serif';

/*
 * Neutral inks and fills follow the theme: a black line drawn in light mode stays visible in
 * dark mode and a near-white card does not glare. Coloured picks are kept exactly as chosen.
 */
const DARK_INKS = new Set(['#171717', '#0f172a', '#000000', '#1e293b']);
const LIGHT_INKS = new Set(['#e5e5e5', '#e2e8f0', '#f8fafc', '#ffffff']);
const LIGHT_FILLS = new Set(['#f5f5f5', '#e2e8f0', '#ffffff', '#f8fafc']);
const DARK_FILLS = new Set(['#262626', '#1e293b', '#171717', '#0f172a']);

export function adaptToTheme(el: DrawElement, theme: DrawTheme): DrawElement {
  const stroke = el.strokeColor.toLowerCase();
  const fill = el.fillColor.toLowerCase();
  let strokeColor = el.strokeColor;
  let fillColor = el.fillColor;
  if (theme === 'dark') {
    if (DARK_INKS.has(stroke)) strokeColor = '#e5e5e5';
    if (LIGHT_FILLS.has(fill)) fillColor = '#262626';
  } else {
    if (LIGHT_INKS.has(stroke)) strokeColor = '#171717';
    if (DARK_FILLS.has(fill)) fillColor = '#f5f5f5';
  }
  return strokeColor === el.strokeColor && fillColor === el.fillColor ? el : { ...el, strokeColor, fillColor };
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function getStrokeDash(style: StrokeStyle, width: number): number[] | undefined {
  if (style === 'dashed') return [width * 4, width * 3];
  if (style === 'dotted') return [width * 1.2, width * 2.5];
  return undefined;
}

function buildRoughOptions(el: DrawElement, sketchMode: boolean): Options {
  const dash = getStrokeDash(el.strokeStyle, el.strokeWidth);
  return {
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
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  color: string,
  strokeWidth: number,
) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const headLen = Math.max(10, strokeWidth * 4);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLen * Math.cos(angle - Math.PI / 6),
    to.y - headLen * Math.sin(angle - Math.PI / 6),
  );
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLen * Math.cos(angle + Math.PI / 6),
    to.y - headLen * Math.sin(angle + Math.PI / 6),
  );
  ctx.stroke();
  ctx.restore();
}

function drawElementText(
  ctx: CanvasRenderingContext2D,
  el: DrawElement,
  centerX: number,
  centerY: number,
  theme: DrawTheme = 'dark',
) {
  if (!el.text) return;
  const fontSize = el.fontSize ?? 15;
  ctx.save();
  ctx.font = `500 ${fontSize}px ${FONT_STACK}`;
  ctx.fillStyle = el.strokeColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lines = el.text.split('\n');
  const lineHeight = fontSize * 1.3;
  const startY = centerY - ((lines.length - 1) * lineHeight) / 2;

  if (el.type === 'arrow' || el.type === 'line') {
    const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width), 20);
    const totalH = lines.length * lineHeight;
    ctx.fillStyle = SCENE_COLORS[theme].labelBg;
    ctx.fillRect(centerX - maxW / 2 - 6, centerY - totalH / 2 - 3, maxW + 12, totalH + 6);
    ctx.fillStyle = el.strokeColor;
  }

  lines.forEach((line, idx) => {
    ctx.fillText(line, centerX, startY + idx * lineHeight);
  });
  ctx.restore();
}

export function renderElement(
  ctx: CanvasRenderingContext2D,
  rc: RoughCanvas,
  el: DrawElement,
  sketchMode: boolean,
  theme: DrawTheme = 'light',
) {
  el = adaptToTheme(el, theme);
  const opts = buildRoughOptions(el, sketchMode);

  if (el.type === 'icon') {
    const { x, y, width, height } = normalizeBounds(el);
    const cx = x + width / 2;
    if (sketchMode) {
      rc.rectangle(x, y, width, height, opts);
    } else {
      ctx.save();
      roundedRectPath(ctx, x, y, width, height, 12);
      if (el.fillStyle !== 'none') {
        ctx.fillStyle = el.fillColor;
        ctx.fill();
      }
      const dash = getStrokeDash(el.strokeStyle, el.strokeWidth);
      if (dash) ctx.setLineDash(dash);
      ctx.strokeStyle = el.strokeColor;
      ctx.lineWidth = el.strokeWidth;
      ctx.stroke();
      ctx.restore();
    }
    if (el.nodeType) {
      const color = el.iconColor ?? defaultIconColor(el.nodeType);
      const size = Math.max(16, Math.min(44, Math.min(width, height) * 0.3));
      const tile = size * 1.55;
      const iconCy = el.text ? y + height * 0.4 : y + height / 2;
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = color;
      roundedRectPath(ctx, cx - tile / 2, iconCy - tile / 2, tile, tile, tile * 0.24);
      ctx.fill();
      ctx.restore();
      const img = getIconImage(el.nodeType, color);
      if (img) ctx.drawImage(img, cx - size / 2, iconCy - size / 2, size, size);
    }
    drawElementText(ctx, { ...el, fontSize: el.fontSize ?? 13 }, cx, y + height * 0.8, theme);
    return;
  }

  if (el.type === 'rectangle') {
    const { x, y, width, height } = normalizeBounds(el);
    rc.rectangle(x, y, width, height, opts);
    drawElementText(ctx, el, x + width / 2, y + height / 2, theme);
    return;
  }

  if (el.type === 'ellipse') {
    const { x, y, width, height } = normalizeBounds(el);
    rc.ellipse(x + width / 2, y + height / 2, width, height, opts);
    drawElementText(ctx, el, x + width / 2, y + height / 2, theme);
    return;
  }

  if (el.type === 'diamond') {
    const { x, y, width, height } = normalizeBounds(el);
    const pts: [number, number][] = [
      [x + width / 2, y],
      [x + width, y + height / 2],
      [x + width / 2, y + height],
      [x, y + height / 2],
    ];
    rc.polygon(pts, opts);
    drawElementText(ctx, el, x + width / 2, y + height / 2, theme);
    return;
  }

  if (el.type === 'cylinder') {
    const { x, y, width, height } = normalizeBounds(el);
    const ry = Math.min(height * 0.16, 22);
    const cx = x + width / 2;
    if (el.fillStyle !== 'none') {
      rc.rectangle(x, y + ry, width, Math.max(height - ry * 2, 2), {
        ...opts,
        stroke: 'transparent',
      });
    }
    rc.ellipse(cx, y + ry, width, ry * 2, opts);
    rc.line(x, y + ry, x, y + height - ry, opts);
    rc.line(x + width, y + ry, x + width, y + height - ry, opts);
    rc.arc(cx, y + height - ry, width, ry * 2, 0, Math.PI, false, {
      ...opts,
      fill: undefined,
    });
    drawElementText(ctx, el, cx, y + height / 2 + ry * 0.25, theme);
    return;
  }

  if (el.type === 'arrow' || el.type === 'line') {
    const { start, end } = getConnectorEndpoints(el);
    const routing = el.routing ?? 'straight';

    if (routing === 'curved') {
      const midX = (start.x + end.x) / 2;
      const midY = (start.y + end.y) / 2;
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const ctrl: Point = { x: midX - dy * 0.2, y: midY + dx * 0.2 };
      const path = `M ${start.x} ${start.y} Q ${ctrl.x} ${ctrl.y} ${end.x} ${end.y}`;
      rc.path(path, { ...opts, fill: undefined });
      if (el.type === 'arrow') {
        drawArrowhead(ctx, ctrl, end, el.strokeColor, el.strokeWidth);
      }
      drawElementText(ctx, el, (start.x + 2 * ctrl.x + end.x) / 4, (start.y + 2 * ctrl.y + end.y) / 4, theme);
      return;
    }

    const pts = getConnectorPathPoints(el);
    const pairs: [number, number][] = pts.map((p) => [p.x, p.y]);
    rc.linearPath(pairs, { ...opts, fill: undefined });
    if (el.type === 'arrow' && pts.length >= 2) {
      drawArrowhead(ctx, pts[pts.length - 2], pts[pts.length - 1], el.strokeColor, el.strokeWidth);
    }
    const midIdx = Math.floor(pts.length / 2);
    const labelPt =
      pts.length % 2 === 0
        ? {
            x: (pts[midIdx - 1].x + pts[midIdx].x) / 2,
            y: (pts[midIdx - 1].y + pts[midIdx].y) / 2,
          }
        : pts[midIdx];
    drawElementText(ctx, el, labelPt.x, labelPt.y, theme);
    return;
  }

  if (el.type === 'freedraw' && el.points && el.points.length > 1) {
    ctx.save();
    ctx.strokeStyle = el.strokeColor;
    ctx.lineWidth = el.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const dash = getStrokeDash(el.strokeStyle, el.strokeWidth);
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(el.points[0].x, el.points[0].y);
    for (let i = 1; i < el.points.length - 1; i++) {
      const xc = (el.points[i].x + el.points[i + 1].x) / 2;
      const yc = (el.points[i].y + el.points[i + 1].y) / 2;
      ctx.quadraticCurveTo(el.points[i].x, el.points[i].y, xc, yc);
    }
    const last = el.points[el.points.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (el.type === 'text') {
    const { x, y, width, height } = normalizeBounds(el);
    drawElementText(ctx, el, x + width / 2, y + height / 2, theme);
  }
}

export function renderDotGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: Viewport,
  color = SCENE_COLORS.light.grid,
) {
  const step = GRID_SIZE * viewport.zoom;
  if (step < 8) return;

  const offsetX = ((viewport.x % step) + step) % step;
  const offsetY = ((viewport.y % step) + step) % step;

  ctx.save();
  ctx.fillStyle = color;
  for (let x = offsetX; x < width; x += step) {
    for (let y = offsetY; y < height; y += step) {
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
  ctx.restore();
}

export function renderCanvasScene(
  canvas: HTMLCanvasElement,
  elements: DrawElement[],
  selectedIds: string[],
  viewport: Viewport,
  options: {
    gridEnabled: boolean;
    sketchMode: boolean;
    theme: DrawTheme;
    marquee: MarqueeBox | null;
    hoveredAnchor: Point | null;
    showAnchors: boolean;
    editingId: string | null;
  },
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.width / dpr;
  const cssH = canvas.height / dpr;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const colors = SCENE_COLORS[options.theme];
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, cssW, cssH);

  if (options.gridEnabled) {
    renderDotGrid(ctx, cssW, cssH, viewport, colors.grid);
  }

  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.zoom, viewport.zoom);

  const rc = rough.canvas(canvas);

  for (const el of elements) {
    if (el.id === options.editingId && el.type === 'text') continue;
    renderElement(ctx, rc, el, options.sketchMode, options.theme);
  }

  // Show anchor points when drawing connectors
  if (options.showAnchors) {
    ctx.save();
    for (const el of elements) {
      if (!isShapeElement(el)) continue;
      const anchors = getShapeAnchors(el);
      Object.values(anchors).forEach((pt) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4 / viewport.zoom, 0, Math.PI * 2);
        ctx.fillStyle = colors.accent;
        ctx.globalAlpha = 0.5;
        ctx.fill();
        ctx.globalAlpha = 1;
      });
    }
    if (options.hoveredAnchor) {
      ctx.beginPath();
      ctx.arc(options.hoveredAnchor.x, options.hoveredAnchor.y, 7 / viewport.zoom, 0, Math.PI * 2);
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 2 / viewport.zoom;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Selection boxes & resize handles
  if (selectedIds.length > 0) {
    ctx.save();
    for (const id of selectedIds) {
      const el = elements.find((item) => item.id === id);
      if (!el) continue;
      const b = getElementBounds(el);
      const pad = 6 / viewport.zoom;
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 1.5 / viewport.zoom;
      ctx.setLineDash([4 / viewport.zoom, 4 / viewport.zoom]);
      ctx.strokeRect(b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2);

      if (selectedIds.length === 1 && el.type !== 'arrow' && el.type !== 'line' && el.type !== 'freedraw') {
        ctx.setLineDash([]);
        const handles = getResizeHandles(b);
        const hs = 7 / viewport.zoom;
        Object.values(handles).forEach((h) => {
          ctx.fillStyle = colors.handleFill;
          ctx.strokeStyle = colors.accent;
          ctx.lineWidth = 1.5 / viewport.zoom;
          ctx.fillRect(h.x - hs / 2, h.y - hs / 2, hs, hs);
          ctx.strokeRect(h.x - hs / 2, h.y - hs / 2, hs, hs);
        });
      }
    }
    ctx.restore();
  }

  // Marquee selection box
  if (options.marquee) {
    const mx = Math.min(options.marquee.startX, options.marquee.endX);
    const my = Math.min(options.marquee.startY, options.marquee.endY);
    const mw = Math.abs(options.marquee.endX - options.marquee.startX);
    const mh = Math.abs(options.marquee.endY - options.marquee.startY);
    ctx.save();
    ctx.fillStyle = colors.accent;
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.fillRect(mx, my, mw, mh);
    ctx.globalAlpha = 1;
    ctx.strokeRect(mx, my, mw, mh);
    ctx.restore();
  }

  ctx.restore();
}
