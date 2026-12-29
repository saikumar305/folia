import { resizeSlides, setAllColors } from './backgrounds.ts';
import { extent } from './geometry.ts';
import {
  photo,
  WIDTH,
  height,
  example,
  changeRatio,
  clamp,
  type Project,
  type Photo,
  MAX_SLIDES,
} from './model.ts';

export const layouts = ['Full bleed', 'Diptych', 'Mosaic', 'Panorama'] as const;
export type Layout = (typeof layouts)[number];

export type GridCell = readonly [x: number, y: number, w: number, h: number];
export type GridPreset = {
  id: string;
  label: string;
  cells: readonly GridCell[];
};

export const gridPresets = [
  { id: 'full', label: '1 Full', cells: [[0, 0, 1, 1]] },
  {
    id: 'rows-2',
    label: '2 Rows',
    cells: [
      [0, 0, 1, 0.5],
      [0, 0.5, 1, 0.5],
    ],
  },
  {
    id: 'cols-2',
    label: '2 Cols',
    cells: [
      [0, 0, 0.5, 1],
      [0.5, 0, 0.5, 1],
    ],
  },
  {
    id: 'top-3',
    label: '3 Top',
    cells: [
      [0, 0, 1, 0.58],
      [0, 0.58, 0.5, 0.42],
      [0.5, 0.58, 0.5, 0.42],
    ],
  },
  {
    id: 'side-3',
    label: '3 Side',
    cells: [
      [0, 0, 0.56, 1],
      [0.56, 0, 0.44, 0.5],
      [0.56, 0.5, 0.44, 0.5],
    ],
  },
  {
    id: 'side-3-r',
    label: '3 Right',
    cells: [
      [0, 0, 0.44, 0.5],
      [0, 0.5, 0.44, 0.5],
      [0.44, 0, 0.56, 1],
    ],
  },
  {
    id: 'rows-3',
    label: '3 Rows',
    cells: [
      [0, 0, 1, 1 / 3],
      [0, 1 / 3, 1, 1 / 3],
      [0, 2 / 3, 1, 1 / 3],
    ],
  },
  {
    id: 'cols-3',
    label: '3 Cols',
    cells: [
      [0, 0, 1 / 3, 1],
      [1 / 3, 0, 1 / 3, 1],
      [2 / 3, 0, 1 / 3, 1],
    ],
  },
  {
    id: 'grid-4',
    label: '2×2',
    cells: [
      [0, 0, 0.5, 0.5],
      [0.5, 0, 0.5, 0.5],
      [0, 0.5, 0.5, 0.5],
      [0.5, 0.5, 0.5, 0.5],
    ],
  },
  {
    id: 'feature-4',
    label: '4 Top',
    cells: [
      [0, 0, 1, 0.6],
      [0, 0.6, 1 / 3, 0.4],
      [1 / 3, 0.6, 1 / 3, 0.4],
      [2 / 3, 0.6, 1 / 3, 0.4],
    ],
  },
  {
    id: 'grid-6',
    label: '2×3',
    cells: [
      [0, 0, 0.5, 1 / 3],
      [0.5, 0, 0.5, 1 / 3],
      [0, 1 / 3, 0.5, 1 / 3],
      [0.5, 1 / 3, 0.5, 1 / 3],
      [0, 2 / 3, 0.5, 1 / 3],
      [0.5, 2 / 3, 0.5, 1 / 3],
    ],
  },
  {
    id: 'grid-9',
    label: '3×3',
    cells: [
      [0, 0, 1 / 3, 1 / 3],
      [1 / 3, 0, 1 / 3, 1 / 3],
      [2 / 3, 0, 1 / 3, 1 / 3],
      [0, 1 / 3, 1 / 3, 1 / 3],
      [1 / 3, 1 / 3, 1 / 3, 1 / 3],
      [2 / 3, 1 / 3, 1 / 3, 1 / 3],
      [0, 2 / 3, 1 / 3, 1 / 3],
      [1 / 3, 2 / 3, 1 / 3, 1 / 3],
      [2 / 3, 2 / 3, 1 / 3, 1 / 3],
    ],
  },
] as const satisfies readonly GridPreset[];

export type GridId = (typeof gridPresets)[number]['id'];

export function isSlideEmpty(p: Project, slideIndex: number) {
  const start = slideIndex * WIDTH;
  const end = (slideIndex + 1) * WIDTH;
  return !p.layers.some((layer) => {
    if (layer.hidden) return false;
    const radius = extent(layer).x;
    return layer.x + radius > start + 1 && layer.x - radius < end - 1;
  });
}

export function gridFrames(
  p: Project,
  slideIndex: number,
  gridId: GridId,
  gap = 0,
  padding = 0,
): Photo[] {
  const preset = gridPresets.find((entry) => entry.id === gridId) ?? gridPresets[0];
  const h = height(p);
  const pad = clamp(padding, 0, Math.min(WIDTH, h) * 0.2);
  const spacing = clamp(gap, 0, Math.min(WIDTH, h) * 0.12);
  const innerW = WIDTH - 2 * pad;
  const innerH = h - 2 * pad;
  const left = slideIndex * WIDTH;
  return preset.cells.map(([rx, ry, rw, rh]) => {
    const x0 = left + pad + rx * innerW + (rx > 1e-6 ? spacing / 2 : 0);
    const x1 = left + pad + (rx + rw) * innerW - (rx + rw < 1 - 1e-6 ? spacing / 2 : 0);
    const y0 = pad + ry * innerH + (ry > 1e-6 ? spacing / 2 : 0);
    const y1 = pad + (ry + rh) * innerH - (ry + rh < 1 - 1e-6 ? spacing / 2 : 0);
    return photo('', (x0 + x1) / 2, (y0 + y1) / 2, Math.max(40, x1 - x0), Math.max(40, y1 - y0));
  });
}

export function applySlideGrid(
  p: Project,
  slideIndex: number,
  gridId: GridId,
  gap = 0,
  padding = 0,
  keepExisting = true,
) {
  const target = clamp(Math.floor(slideIndex), 0, p.count - 1);
  const slots = gridFrames(p, target, gridId, gap, padding);
  const start = target * WIDTH;
  const end = (target + 1) * WIDTH;
  const removable = p.layers.filter((l): l is Photo => {
    if (l.kind !== 'photo' || l.locked) return false;
    const rx = extent(l).x;
    return l.x - rx >= start - 1 && l.x + rx <= end + 1;
  });
  const existing = keepExisting ? removable.filter((l) => Boolean(l.source)) : [];
  const firstIndex = removable.length ? p.layers.indexOf(removable[0]) : -1;
  const removeSet = new Set(removable);
  p.layers = p.layers.filter((l) => !removeSet.has(l as Photo));
  delete p.templateName;

  const placed: Photo[] = slots.map((slot, index) => {
    const prior = existing[index];
    if (!prior) return slot;
    return {
      ...prior,
      x: slot.x,
      y: slot.y,
      w: slot.w,
      h: slot.h,
      angle: 0,
    };
  });

  // Insert where the slide's photos lived (or behind text/stickers) so overlays stay on top.
  const firstOverlay = p.layers.findIndex((l) => l.kind !== 'photo');
  const insertAt =
    firstIndex >= 0
      ? Math.min(firstIndex, p.layers.length)
      : firstOverlay >= 0
        ? firstOverlay
        : p.layers.length;
  p.layers.splice(insertAt, 0, ...placed);
  return {
    slots: placed,
    empty: placed.filter((l) => !l.source).length,
    trimmed: Math.max(0, existing.length - slots.length),
  };
}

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
