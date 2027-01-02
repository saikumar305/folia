import type { Project } from './model.ts';
import { fonts, type Typeface } from './typography.ts';
import { setAllColors } from './backgrounds.ts';

export type Kit = {
  name: string;
  heading: Typeface;
  body: Typeface;
  ink: string;
  accent: string;
  paper: string;
};
export function readKits(raw: string): Kit[] {
  const kits = JSON.parse(raw);
  if (
    !Array.isArray(kits) ||
    !kits.every(
      (k) =>
        k &&
        typeof k.name === 'string' &&
        k.name.trim() &&
        k.name.length <= 40 &&
        fonts.includes(k.heading) &&
        fonts.includes(k.body) &&
        [k.ink, k.accent, k.paper].every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)),
    )
  )
    throw Error('Invalid brand kits');
  return kits;
}

export function applyKit(project: Project, kit: Kit, background: boolean) {
  if (background) setAllColors(project, kit.paper);
  for (const layer of project.layers) {
    if (layer.locked) continue;
    if (layer.kind === 'text') {
      layer.font = layer.h >= 140 ? kit.heading : kit.body;
      layer.color = kit.ink;
      if (layer.box) layer.box.fill = kit.paper;
      if (layer.effect) layer.accent = kit.accent;
    } else if (layer.kind === 'sticker') layer.color = kit.accent;
  }
}
