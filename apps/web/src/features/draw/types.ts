export type ToolType =
  | 'select'
  | 'rectangle'
  | 'cylinder'
  | 'diamond'
  | 'ellipse'
  | 'arrow'
  | 'line'
  | 'freedraw'
  | 'text';

export type ElementType = Exclude<ToolType, 'select'>;

export type FillStyle = 'hachure' | 'solid' | 'none';
export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type ArrowRouting = 'straight' | 'curved' | 'orthogonal';
export type AnchorSide = 'top' | 'right' | 'bottom' | 'left';

export interface Point {
  x: number;
  y: number;
}

export interface AnchorBinding {
  elementId: string;
  side: AnchorSide;
}

export interface DrawElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  strokeColor: string;
  fillColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  text?: string;
  fontSize?: number;
  groupId?: string;
  seed: number;
  // For line / arrow
  points?: Point[];
  routing?: ArrowRouting;
  startBinding?: AnchorBinding | null;
  endBinding?: AnchorBinding | null;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface DrawStyleDefaults {
  strokeColor: string;
  fillColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  routing: ArrowRouting;
}

export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface MarqueeBox {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}
