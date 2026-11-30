import rough from 'roughjs';
import { getElementBounds } from './geometry';
import { renderElement } from './renderer';
import type { DrawElement } from './types';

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

export function exportToPng(
  elements: DrawElement[],
  title: string,
  sketchMode: boolean,
  theme: 'dark' | 'light' = 'dark',
) {
  const box = getSceneBoundingBox(elements);
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = box.width * scale;
  canvas.height = box.height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);
  ctx.fillStyle = theme === 'light' ? '#f8fafc' : '#0b1120';
  ctx.fillRect(0, 0, box.width, box.height);
  ctx.translate(-box.minX, -box.minY);

  const rc = rough.canvas(canvas);
  for (const el of elements) {
    renderElement(ctx, rc, el, sketchMode);
  }

  canvas.toBlob((blob) => {
    if (blob) {
      triggerDownload(blob, `${title.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.png`);
    }
  }, 'image/png');
}

export function exportToSvg(
  elements: DrawElement[],
  title: string,
  sketchMode: boolean,
  theme: 'dark' | 'light' = 'dark',
) {
  const box = getSceneBoundingBox(elements);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('viewBox', `${box.minX} ${box.minY} ${box.width} ${box.height}`);
  svg.setAttribute('width', String(box.width));
  svg.setAttribute('height', String(box.height));

  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('x', String(box.minX));
  bg.setAttribute('y', String(box.minY));
  bg.setAttribute('width', String(box.width));
  bg.setAttribute('height', String(box.height));
  bg.setAttribute('fill', theme === 'light' ? '#f8fafc' : '#0b1120');
  svg.appendChild(bg);

  const rs = rough.svg(svg);
  for (const el of elements) {
    const opts = {
      seed: el.seed,
      roughness: sketchMode ? 1.5 : 0,
      stroke: el.strokeColor,
      strokeWidth: el.strokeWidth,
      fill: el.fillStyle === 'none' ? undefined : el.fillColor,
      fillStyle: el.fillStyle === 'solid' ? 'solid' : 'hachure',
    };
    if (el.type === 'rectangle') {
      svg.appendChild(rs.rectangle(el.x, el.y, el.width, el.height, opts));
    } else if (el.type === 'ellipse') {
      svg.appendChild(rs.ellipse(el.x + el.width / 2, el.y + el.height / 2, el.width, el.height, opts));
    } else if (el.type === 'diamond') {
      svg.appendChild(
        rs.polygon(
          [
            [el.x + el.width / 2, el.y],
            [el.x + el.width, el.y + el.height / 2],
            [el.x + el.width / 2, el.y + el.height],
            [el.x, el.y + el.height / 2],
          ],
          opts,
        ),
      );
    } else if (el.type === 'arrow' || el.type === 'line') {
      const pts = el.points ?? [
        { x: el.x, y: el.y },
        { x: el.x + el.width, y: el.y + el.height },
      ];
      svg.appendChild(rs.linearPath(pts.map((p) => [p.x, p.y]), { ...opts, fill: undefined }));
    }
  }

  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(svg);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `${title.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.svg`);
}

export function exportToJson(elements: DrawElement[], title: string) {
  const payload = JSON.stringify({ title, version: 1, elements }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  triggerDownload(blob, `${title.toLowerCase().replace(/\s+/g, '-') || 'diagram'}.json`);
}
