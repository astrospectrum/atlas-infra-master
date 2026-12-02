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
import type { DrawElement, MarqueeBox, Point, StrokeStyle, Viewport } from './types';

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
  theme: 'dark' | 'light' = 'dark',
) {
  if (!el.text) return;
  const fontSize = el.fontSize ?? 15;
  ctx.save();
  ctx.font = `500 ${fontSize}px Inter, ui-sans-serif, system-ui, sans-serif`;
  ctx.fillStyle = el.strokeColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lines = el.text.split('\n');
  const lineHeight = fontSize * 1.3;
  const startY = centerY - ((lines.length - 1) * lineHeight) / 2;

  if (el.type === 'arrow' || el.type === 'line') {
    const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width), 20);
    const totalH = lines.length * lineHeight;
    ctx.fillStyle = theme === 'light' ? 'rgba(248, 250, 252, 0.92)' : 'rgba(15, 23, 42, 0.88)';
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
) {
  const opts = buildRoughOptions(el, sketchMode);

  if (el.type === 'rectangle') {
    const { x, y, width, height } = normalizeBounds(el);
    rc.rectangle(x, y, width, height, opts);
    drawElementText(ctx, el, x + width / 2, y + height / 2);
    return;
  }

  if (el.type === 'ellipse') {
    const { x, y, width, height } = normalizeBounds(el);
    rc.ellipse(x + width / 2, y + height / 2, width, height, opts);
    drawElementText(ctx, el, x + width / 2, y + height / 2);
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
    drawElementText(ctx, el, x + width / 2, y + height / 2);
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
    drawElementText(ctx, el, cx, y + height / 2 + ry * 0.25);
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
      drawElementText(ctx, el, (start.x + 2 * ctrl.x + end.x) / 4, (start.y + 2 * ctrl.y + end.y) / 4);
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
    drawElementText(ctx, el, labelPt.x, labelPt.y);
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
    drawElementText(ctx, el, x + width / 2, y + height / 2);
  }
}

export function renderDotGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: Viewport,
) {
  const step = GRID_SIZE * viewport.zoom;
  if (step < 8) return;

  const offsetX = ((viewport.x % step) + step) % step;
  const offsetY = ((viewport.y % step) + step) % step;

  ctx.save();
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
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
    theme: 'dark' | 'light';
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
  ctx.fillStyle = options.theme === 'light' ? '#f8fafc' : '#0b1120';
  ctx.fillRect(0, 0, cssW, cssH);

  if (options.gridEnabled) {
    renderDotGrid(ctx, cssW, cssH, viewport);
  }

  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.zoom, viewport.zoom);

  const rc = rough.canvas(canvas);

  for (const el of elements) {
    if (el.id === options.editingId && el.type === 'text') continue;
    renderElement(ctx, rc, el, options.sketchMode);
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
        ctx.fillStyle = 'rgba(56, 189, 248, 0.5)';
        ctx.fill();
      });
    }
    if (options.hoveredAnchor) {
      ctx.beginPath();
      ctx.arc(options.hoveredAnchor.x, options.hoveredAnchor.y, 7 / viewport.zoom, 0, Math.PI * 2);
      ctx.strokeStyle = '#38bdf8';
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
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5 / viewport.zoom;
      ctx.setLineDash([4 / viewport.zoom, 4 / viewport.zoom]);
      ctx.strokeRect(b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2);

      if (selectedIds.length === 1 && el.type !== 'arrow' && el.type !== 'line' && el.type !== 'freedraw') {
        ctx.setLineDash([]);
        const handles = getResizeHandles(b);
        const hs = 7 / viewport.zoom;
        Object.values(handles).forEach((h) => {
          ctx.fillStyle = '#0f172a';
          ctx.strokeStyle = '#38bdf8';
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
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1 / viewport.zoom;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);
    ctx.restore();
  }

  ctx.restore();
}
