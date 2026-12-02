/**
 * Pure rules of the photo annotation editor: shapes, coordinates and undo.
 * Everything is expressed in image pixels, so the saved photo does not depend on the screen size.
 */

export interface Point {
  x: number;
  y: number;
}

export const ANNOTATION_TOOLS = {
  pen: "Caneta",
  arrow: "Seta",
  rect: "Retângulo",
  ellipse: "Círculo",
  text: "Texto",
} as const;

export type AnnotationTool = keyof typeof ANNOTATION_TOOLS;

export const ANNOTATION_COLORS = [
  { value: "#e11d48", label: "Vermelho" },
  { value: "#f59e0b", label: "Amarelo" },
  { value: "#16a34a", label: "Verde" },
  { value: "#2563eb", label: "Azul" },
  { value: "#ffffff", label: "Branco" },
  { value: "#0f172a", label: "Preto" },
] as const;

export const DEFAULT_ANNOTATION_COLOR = ANNOTATION_COLORS[0].value;
export const ANNOTATION_TEXT_MAX = 80;
export const ANNOTATION_SHAPES_MAX = 200;

export type Shape =
  | { kind: "pen"; color: string; width: number; points: Point[] }
  | { kind: "arrow" | "rect" | "ellipse"; color: string; width: number; from: Point; to: Point }
  | { kind: "text"; color: string; size: number; at: Point; text: string };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Stroke width that looks the same on a small and on a large photo. */
export const strokeWidthFor = (imageWidth: number, imageHeight: number) =>
  Math.max(3, Math.round(Math.max(imageWidth, imageHeight) / 250));

export const textSizeFor = (imageWidth: number, imageHeight: number) =>
  Math.max(16, Math.round(Math.max(imageWidth, imageHeight) / 30));

/** Screen position (relative to the displayed canvas) to image pixels, kept inside the photo. */
export function toImagePoint(
  clientX: number,
  clientY: number,
  box: { left: number; top: number; width: number; height: number },
  imageWidth: number,
  imageHeight: number
): Point {
  if (box.width <= 0 || box.height <= 0) return { x: 0, y: 0 };
  return {
    x: clamp(((clientX - box.left) / box.width) * imageWidth, 0, imageWidth),
    y: clamp(((clientY - box.top) / box.height) * imageHeight, 0, imageHeight),
  };
}

/** Rectangle between two opposite corners, whatever the drag direction. */
export function normalizeBox(a: Point, b: Point): { x: number; y: number; width: number; height: number } {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

/** The two ends of the arrow head, at `to`, opening backwards along the shaft. */
export function arrowHead(from: Point, to: Point, size: number): [Point, Point] {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const spread = Math.PI / 7;
  return [
    { x: to.x - size * Math.cos(angle - spread), y: to.y - size * Math.sin(angle - spread) },
    { x: to.x - size * Math.cos(angle + spread), y: to.y - size * Math.sin(angle + spread) },
  ];
}

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Ignores accidental taps: a shape needs a minimum size to be kept. */
export function isMeaningful(shape: Shape, minSize: number): boolean {
  switch (shape.kind) {
    case "pen":
      return shape.points.length > 1 && shape.points.some((p) => distance(p, shape.points[0]) >= minSize);
    case "text":
      return cleanAnnotationText(shape.text).length > 0;
    default:
      return distance(shape.from, shape.to) >= minSize;
  }
}

export function cleanAnnotationText(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, ANNOTATION_TEXT_MAX);
}

export function addShape(shapes: readonly Shape[], shape: Shape): Shape[] {
  return [...shapes, shape].slice(-ANNOTATION_SHAPES_MAX);
}

export const undoShape = (shapes: readonly Shape[]): Shape[] => shapes.slice(0, -1);
