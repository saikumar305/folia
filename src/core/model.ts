import type { Motion } from './motion.ts';
import type { TextStyle } from './text-effects.ts';
import type { Typeface, BoxStyle } from './typography.ts';
import type { Shape, StickerId } from './art.ts';
import type { Tear } from './paper.ts';
export const WIDTH = 1080;
export const MAX_SLIDES = 20;
export const formats = { '4:5': 1350, '1:1': 1080, '3:4': 1440, '9:16': 1920 };
export type Ratio = keyof typeof formats;
export type Point = { x: number; y: number };
// Coordinates are in output pixels, measured from the layer's center.
export type Frame = Point & {
  id?: string;
  w: number;
  h: number;
  angle: number;
  opacity?: number;
  flipX?: boolean;
  flipY?: boolean;
  locked?: boolean;
  hidden?: boolean;
};

export type Photo = Frame & {
  kind: 'photo';
  source: string;
  followsSlide?: true;
  start?: number;
  end?: number;
  muted?: boolean;
  zoom: number;
  focusX: number;
  focusY: number;
  border: number;
  borderColor?: string;
  shadow?: number;
  shape?: Shape;
  tear?: Tear;
};
export const alignments = ['left', 'center', 'right'] as const;
export type TextAlign = (typeof alignments)[number];
export type Caption = Frame &
  TextStyle & {
    kind: 'text';
    value: string;
    color: string;
    font: Typeface;
    align?: TextAlign;
    box?: { style: BoxStyle; fill: string };
  };
export type Sticker = Frame & {
  kind: 'sticker';
  design: StickerId;
  color: string;
  motion?: Motion;
};
export type Layer = Photo | Caption | Sticker;
export type Project = {
  title: string;
  templateName?: string;
  ratio: Ratio;
  count: number;
  background: string;
  slideColors?: string[];
  gradientEnds?: (string | null)[];
  layers: Layer[];
  music?: { id: string; name: string; file: Blob; volume: number };
};
export const height = (p: Project) => formats[p.ratio];
export const isEmptySlot = (layer: Layer): layer is Photo =>
  layer.kind === 'photo' && !layer.source;
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));
export function shadowMetrics(shadow: number | undefined, scale: number) {
  const level = clamp(shadow ?? 0, 0, 100) / 100;
  if (!level) return null;
  return {
    blur: level * 48 * scale,
    offsetY: level * 18 * scale,
    color: `rgba(20, 18, 30, ${(0.12 + level * 0.28).toFixed(3)})`,
  };
}
export const defaultTitle = 'Untitled carousel';
export const sampleTitle = 'Amalfi Summer';
export function blank(): Project {
  return { title: defaultTitle, count: 3, ratio: '4:5', background: '#ffffff', layers: [] };
}
export function photo(
  source: string,
  x: number,
  y: number,
  w: number,
  h: number,
  angle = 0,
  border = 0,
): Photo {
  return { kind: 'photo', source, x, y, w, h, angle, border, zoom: 1, focusX: 0.5, focusY: 0.5 };
}
export function caption(
  value: string,
  x: number,
  y: number,
  w: number,
  h: number,
  font: Typeface = 'italic Georgia',
  color = '#fff9df',
): Caption {
  return { kind: 'text', value, x, y, w, h, font, color, angle: 0 };
}
export function changeRatio(p: Project, ratio: Ratio) {
  const scale = formats[ratio] / height(p);
  for (const l of p.layers) {
    l.y *= scale;
    if (l.kind === 'photo') l.h *= scale;
  }
  p.ratio = ratio;
}
export function example(): Project {
  const title = caption('Amalfi', 495, 261, 872, 300);
  const subtitle = caption('P O S T C A R D S   F R O M', 485, 98, 720, 46, 'bold Arial');
  const sun = caption('☼', 1980, 687, 320, 342, 'Arial', '#ffdf5f');
  sun.angle = 12;
  return {
    ...blank(),
    title: sampleTitle,
    background: '#fff8ec',
    layers: [
      photo('sample0', 554, 675, 1108, 1350),
      photo('sample1', 1610, 345, 966, 560),
      photo('sample2', 1610, 1008, 966, 560),
      photo('sample4', 2690, 675, 1100, 1350),
      photo('sample3', 1090, 931, 586, 700, -9, 27),
      photo('sample5', 2190, 392, 530, 588, 9, 26),
      title,
      subtitle,
      sun,
    ],
  };
}
