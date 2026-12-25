import type { Project } from './model.ts';

export function slideColor(p: Project, index: number) {
  return p.slideColors?.[index] ?? p.background;
}
export function setSlideColor(p: Project, index: number, color: string, end: string | null = null) {
  if (index < 0 || index >= p.count) return;
  const colors = Array.from({ length: p.count }, (_, i) => slideColor(p, i));
  colors[index] = color;
  p.slideColors = colors;
  if (end || p.gradientEnds) {
    const ends = p.gradientEnds ?? Array<string | null>(p.count).fill(null);
    ends[index] = end;
    if (ends.some(Boolean)) p.gradientEnds = ends;
    else delete p.gradientEnds;
  }
}
export function setAllColors(p: Project, color: string, end: string | null = null) {
  p.background = color;
  delete p.slideColors;
  if (end) p.gradientEnds = Array<string>(p.count).fill(end);
  else delete p.gradientEnds;
}
export function resizeSlides(p: Project, count: number) {
  p.count = count;
  if (p.gradientEnds) {
    const ends = Array.from({ length: count }, (_, i) => p.gradientEnds?.[i] ?? null);
    if (ends.some(Boolean)) p.gradientEnds = ends;
    else delete p.gradientEnds;
  }
  if (p.slideColors) p.slideColors = Array.from({ length: count }, (_, i) => slideColor(p, i));
}
