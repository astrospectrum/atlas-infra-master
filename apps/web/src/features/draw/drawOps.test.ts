import { describe, expect, it } from 'vitest';
import { alignElements, cloneElements, distributeElements, translateElement } from './useDrawStore';
import type { DrawElement } from './types';

function box(id: string, x: number, y: number, width = 100, height = 60, extra: Partial<DrawElement> = {}): DrawElement {
  return {
    id,
    type: 'rectangle',
    x,
    y,
    width,
    height,
    strokeColor: '#000',
    fillColor: '#fff',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    seed: 1,
    ...extra,
  };
}

function arrow(id: string, from: string, to: string): DrawElement {
  return {
    ...box(id, 0, 0, 10, 10),
    type: 'arrow',
    points: [
      { x: 0, y: 0 },
      { x: 10, y: 10 },
    ],
    startBinding: { elementId: from, side: 'right' },
    endBinding: { elementId: to, side: 'left' },
  };
}

describe('translateElement', () => {
  it('moves the box and every point', () => {
    const moved = translateElement(arrow('c', 'a', 'b'), 5, -3);
    expect(moved.x).toBe(5);
    expect(moved.y).toBe(-3);
    expect(moved.points).toEqual([
      { x: 5, y: -3 },
      { x: 15, y: 7 },
    ]);
  });
});

describe('cloneElements', () => {
  it('gives copies fresh ids and offsets them', () => {
    const [copy] = cloneElements([box('a', 10, 20)], 20, 20);
    expect(copy.id).not.toBe('a');
    expect(copy.x).toBe(30);
    expect(copy.y).toBe(40);
  });

  it('keeps a connector bound to shapes copied with it and drops bindings to the rest', () => {
    const [a, b, c] = cloneElements([box('a', 0, 0), box('b', 200, 0), arrow('c', 'a', 'b')], 0, 0);
    expect(c.startBinding?.elementId).toBe(a.id);
    expect(c.endBinding?.elementId).toBe(b.id);

    const [lone] = cloneElements([arrow('c', 'a', 'b')], 0, 0);
    expect(lone.startBinding).toBeNull();
    expect(lone.endBinding).toBeNull();
  });

  it('puts copies of one group into a new shared group', () => {
    const [x, y] = cloneElements([box('a', 0, 0, 10, 10, { groupId: 'g1' }), box('b', 0, 0, 10, 10, { groupId: 'g1' })], 0, 0);
    expect(x.groupId).toBeDefined();
    expect(x.groupId).not.toBe('g1');
    expect(y.groupId).toBe(x.groupId);
  });
});

describe('alignElements', () => {
  const els = [box('a', 0, 0, 100, 60), box('b', 300, 100, 50, 40), box('c', 50, 400, 80, 20)];
  const ids = ['a', 'b', 'c'];

  it('aligns left edges to the leftmost box', () => {
    const out = alignElements(els, ids, 'left');
    expect(out.map((e) => e.x)).toEqual([0, 0, 0]);
  });

  it('aligns right edges to the rightmost box', () => {
    const out = alignElements(els, ids, 'right');
    expect(out.map((e) => e.x + e.width)).toEqual([350, 350, 350]);
  });

  it('centres vertically on the middle of the selection', () => {
    const out = alignElements(els, ids, 'middle');
    const mid = (0 + 420) / 2;
    expect(out.map((e) => e.y + e.height / 2)).toEqual([mid, mid, mid]);
  });

  it('leaves unselected elements and single selections alone', () => {
    expect(alignElements(els, ['a'], 'left')).toBe(els);
    const out = alignElements(els, ['a', 'b'], 'top');
    expect(out[2]).toBe(els[2]);
  });
});

describe('distributeElements', () => {
  it('makes the gaps between boxes equal and keeps the outer two in place', () => {
    const els = [box('a', 0, 0, 100, 10), box('b', 130, 0, 40, 10), box('c', 400, 0, 100, 10)];
    const out = distributeElements(els, ['a', 'b', 'c'], 'horizontal');
    const [a, b, c] = out;
    expect(a.x).toBe(0);
    expect(c.x).toBe(400);
    expect(b.x - (a.x + a.width)).toBeCloseTo(c.x - (b.x + b.width));
  });

  it('needs at least three boxes', () => {
    const els = [box('a', 0, 0), box('b', 500, 0)];
    expect(distributeElements(els, ['a', 'b'], 'horizontal')).toBe(els);
  });
});
