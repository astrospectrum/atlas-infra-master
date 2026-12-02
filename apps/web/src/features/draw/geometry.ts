import type {
  AnchorBinding,
  AnchorSide,
  ArrowRouting,
  DrawElement,
  MarqueeBox,
  Point,
  ResizeHandle,
  Viewport,
} from './types';

export const GRID_SIZE = 20;

export function screenToWorld(screenX: number, screenY: number, viewport: Viewport): Point {
  return {
    x: (screenX - viewport.x) / viewport.zoom,
    y: (screenY - viewport.y) / viewport.zoom,
  };
}

export function worldToScreen(worldX: number, worldY: number, viewport: Viewport): Point {
  return {
    x: worldX * viewport.zoom + viewport.x,
    y: worldY * viewport.zoom + viewport.y,
  };
}

export function snapValue(val: number, enabled: boolean, grid = GRID_SIZE): number {
  if (!enabled) return val;
  return Math.round(val / grid) * grid;
}

export function normalizeBounds(el: { x: number; y: number; width: number; height: number }) {
  const x = el.width < 0 ? el.x + el.width : el.x;
  const y = el.height < 0 ? el.y + el.height : el.y;
  const width = Math.abs(el.width);
  const height = Math.abs(el.height);
  return { x, y, width, height };
}

export function isShapeElement(el: DrawElement): boolean {
  return (
    el.type === 'rectangle' ||
    el.type === 'cylinder' ||
    el.type === 'diamond' ||
    el.type === 'ellipse' ||
    el.type === 'icon'
  );
}

export function getShapeAnchors(el: DrawElement): Record<AnchorSide, Point> {
  const { x, y, width, height } = normalizeBounds(el);
  return {
    top: { x: x + width / 2, y },
    right: { x: x + width, y: y + height / 2 },
    bottom: { x: x + width / 2, y: y + height },
    left: { x, y: y + height / 2 },
  };
}

export function findNearestAnchor(
  point: Point,
  elements: DrawElement[],
  excludeId?: string,
  maxDistance = 24,
): { binding: AnchorBinding; point: Point } | null {
  let best: { binding: AnchorBinding; point: Point; dist: number } | null = null;

  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el.id === excludeId || !isShapeElement(el)) continue;
    const anchors = getShapeAnchors(el);
    for (const side of Object.keys(anchors) as AnchorSide[]) {
      const anchorPt = anchors[side];
      const dist = Math.hypot(point.x - anchorPt.x, point.y - anchorPt.y);
      if (dist <= maxDistance && (!best || dist < best.dist)) {
        best = { binding: { elementId: el.id, side }, point: anchorPt, dist };
      }
    }
  }

  return best ? { binding: best.binding, point: best.point } : null;
}

export function getConnectorEndpoints(el: DrawElement): { start: Point; end: Point } {
  if (el.points && el.points.length >= 2) {
    return { start: el.points[0], end: el.points[el.points.length - 1] };
  }
  return {
    start: { x: el.x, y: el.y },
    end: { x: el.x + el.width, y: el.y + el.height },
  };
}

export function computeOrthogonalPoints(
  start: Point,
  end: Point,
  startSide?: AnchorSide,
  endSide?: AnchorSide,
): Point[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  if (startSide === 'left' || startSide === 'right') {
    if (endSide === 'top' || endSide === 'bottom') {
      return [start, { x: end.x, y: start.y }, end];
    }
    const midX = start.x + dx / 2;
    return [start, { x: midX, y: start.y }, { x: midX, y: end.y }, end];
  }

  if (startSide === 'top' || startSide === 'bottom') {
    if (endSide === 'left' || endSide === 'right') {
      return [start, { x: start.x, y: end.y }, end];
    }
    const midY = start.y + dy / 2;
    return [start, { x: start.x, y: midY }, { x: end.x, y: midY }, end];
  }

  if (Math.abs(dx) >= Math.abs(dy)) {
    const midX = start.x + dx / 2;
    return [start, { x: midX, y: start.y }, { x: midX, y: end.y }, end];
  }
  const midY = start.y + dy / 2;
  return [start, { x: start.x, y: midY }, { x: end.x, y: midY }, end];
}

export function getConnectorPathPoints(el: DrawElement): Point[] {
  const { start, end } = getConnectorEndpoints(el);
  const routing: ArrowRouting = el.routing ?? 'straight';
  if (routing === 'orthogonal') {
    return computeOrthogonalPoints(start, end, el.startBinding?.side, el.endBinding?.side);
  }
  return [start, end];
}

export function getElementBounds(el: DrawElement): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (el.type === 'freedraw' && el.points && el.points.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of el.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { x: minX, y: minY, width: Math.max(maxX - minX, 4), height: Math.max(maxY - minY, 4) };
  }
  if (el.type === 'arrow' || el.type === 'line') {
    const pts = getConnectorPathPoints(el);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { x: minX, y: minY, width: Math.max(maxX - minX, 4), height: Math.max(maxY - minY, 4) };
  }
  return normalizeBounds(el);
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function hitTestElement(el: DrawElement, point: Point, tolerance = 8): boolean {
  if (el.type === 'arrow' || el.type === 'line') {
    const pts = getConnectorPathPoints(el);
    for (let i = 0; i < pts.length - 1; i++) {
      if (distanceToSegment(point, pts[i], pts[i + 1]) <= tolerance) {
        return true;
      }
    }
    return false;
  }

  if (el.type === 'freedraw' && el.points) {
    for (let i = 0; i < el.points.length - 1; i++) {
      if (distanceToSegment(point, el.points[i], el.points[i + 1]) <= tolerance) {
        return true;
      }
    }
    return false;
  }

  const { x, y, width, height } = getElementBounds(el);
  return (
    point.x >= x - tolerance &&
    point.x <= x + width + tolerance &&
    point.y >= y - tolerance &&
    point.y <= y + height + tolerance
  );
}

export function getResizeHandles(bounds: {
  x: number;
  y: number;
  width: number;
  height: number;
}): Record<ResizeHandle, Point> {
  const { x, y, width, height } = bounds;
  return {
    nw: { x, y },
    n: { x: x + width / 2, y },
    ne: { x: x + width, y },
    e: { x: x + width, y: y + height / 2 },
    se: { x: x + width, y: y + height },
    s: { x: x + width / 2, y: y + height },
    sw: { x, y: y + height },
    w: { x, y: y + height / 2 },
  };
}

export function hitTestResizeHandle(
  bounds: { x: number; y: number; width: number; height: number },
  point: Point,
  zoom: number,
): ResizeHandle | null {
  const handles = getResizeHandles(bounds);
  const threshold = 8 / zoom;
  for (const key of Object.keys(handles) as ResizeHandle[]) {
    const h = handles[key];
    if (Math.abs(point.x - h.x) <= threshold && Math.abs(point.y - h.y) <= threshold) {
      return key;
    }
  }
  return null;
}

export function elementsInMarquee(elements: DrawElement[], marquee: MarqueeBox): string[] {
  const minX = Math.min(marquee.startX, marquee.endX);
  const maxX = Math.max(marquee.startX, marquee.endX);
  const minY = Math.min(marquee.startY, marquee.endY);
  const maxY = Math.max(marquee.startY, marquee.endY);

  return elements
    .filter((el) => {
      const b = getElementBounds(el);
      return !(b.x + b.width < minX || b.x > maxX || b.y + b.height < minY || b.y > maxY);
    })
    .map((el) => el.id);
}
