import { resizeSlides, setAllColors } from './backgrounds.ts';
import {
  photo,
  WIDTH,
  height,
  example,
  changeRatio,
  type Project,
  type Photo,
  MAX_SLIDES,
} from './model.ts';

export const layouts = ['Full bleed', 'Diptych', 'Mosaic', 'Panorama'] as const;
export type Layout = (typeof layouts)[number];

// Frame boundaries change when switching layouts. Preserve clip and paper edits by source.
function placeFrames(p: Project, frames: Photo[]) {
  delete p.templateName;
  const previous = new Map(p.layers.filter((l) => l.kind === 'photo').map((l) => [l.source, l]));
  p.layers = frames.map((frame) => {
    const prior = previous.get(frame.source);
    if (!prior) return frame;
    const { start, end, muted, tear, shape, borderColor, shadow } = prior;
    return {
      ...frame,
      start,
      end,
      muted,
      shape,
      borderColor,
      shadow,
      tear: tear && { ...tear },
    };
  });
}

// Reuse the six sample frames without adding travel-specific text to user photos.
export function postcards(p: Project, ids: string[]) {
  if (ids.length < 6) return;
  const template = example();
  changeRatio(template, p.ratio);
  p.count = template.count;
  setAllColors(p, template.background);
  const frames = template.layers
    .filter((l): l is Photo => l.kind === 'photo')
    .map((l) => ({ ...l, source: ids[Number(l.source.slice(-1))] }));
  placeFrames(p, frames);
}

export function arrange(p: Project, ids: string[], style: Layout) {
  if (!ids.length) return;
  const h = height(p);
  const frames: Photo[] = [];
  if (style === 'Panorama') {
    frames.push(photo(ids[0], (p.count * WIDTH) / 2, h / 2, p.count * WIDTH, h));
  } else {
    const perSlide = { 'Full bleed': 1, Diptych: 2, Mosaic: 3 }[style];
    resizeSlides(p, Math.min(MAX_SLIDES, Math.ceil(ids.length / perSlide)));
    for (let i = 0; i < p.count; i++) {
      const group = ids.slice(i * perSlide, (i + 1) * perSlide);
      const left = i * WIDTH;
      if (group.length === 1) frames.push(photo(group[0], left + WIDTH / 2, h / 2, WIDTH, h));
      else {
        const top = group.length === 2 ? h / 2 : h * 0.58;
        frames.push(photo(group[0], left + WIDTH / 2, top / 2, WIDTH, top));
        const w = WIDTH / (group.length - 1);
        group
          .slice(1)
          .forEach((id, j) =>
            frames.push(photo(id, left + (j + 0.5) * w, (top + h) / 2, w, h - top)),
          );
      }
    }
  }
  placeFrames(p, frames);
}
