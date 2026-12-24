import type { Layer, Sticker } from './model.ts';
export const categories = [
  'Travel',
  'Everyday',
  'Celebrations',
  'Love',
  'Food',
  'Creators',
  'Shop',
  'Events',
  'Portfolio',
] as const;
export type Template = {
  name: string;
  category: (typeof categories)[number];
  background: string;
  layers: Layer[];
};
export function art(
  design: Sticker['design'],
  color: string,
  x: number,
  y: number,
  w: number,
  h = w,
  angle = 0,
): Sticker {
  return { kind: 'sticker', design, color, x, y, w, h, angle };
}
