import type { Project } from './model.ts';

export function slideColor(p: Project, index: number) {
  return p.slideColors?.[index] ?? p.background;
}
export function setSlideColor(p: Project, index: number, color: string) {
  if (index < 0 || index >= p.count) return;
  const colors = Array.from({ length: p.count }, (_, i) => slideColor(p, i));
  colors[index] = color;
  p.slideColors = colors;
}
export function setAllColors(p: Project, color: string) {
  p.background = color;
  delete p.slideColors;
}
export function resizeSlides(p: Project, count: number) {
  p.count = count;
  if (p.slideColors) p.slideColors = Array.from({ length: count }, (_, i) => slideColor(p, i));
}
