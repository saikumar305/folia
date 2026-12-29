import type { Photo } from '../core/model.ts';
import { paperPalette, tracePaper, type Tear } from '../core/paper.ts';

type Mask = { key: string; outline: Path2D; fibres: Path2D; image: Path2D };
const masks = new WeakMap<Photo, Mask>();
const patterns = new Map<string, CanvasPattern | null>();

function paperGrain(ctx: CanvasRenderingContext2D, light: string, dark: string) {
  const key = `${light}|${dark}`;
  if (patterns.has(key)) return patterns.get(key) ?? null;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 64;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  let s = 1337;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  // Fine cotton speckles.
  for (let i = 0; i < 180; i++) {
    tctx.fillStyle = rand() > 0.45 ? dark : light;
    tctx.fillRect(rand() * 64, rand() * 64, 1 + rand() * 1.4, 1 + rand() * 1.2);
  }
  // Tiny stray paper fibre wisps.
  tctx.lineWidth = 0.7;
  for (let i = 0; i < 28; i++) {
    const x = rand() * 64;
    const y = rand() * 64;
    const a = rand() * Math.PI * 2;
    const len = 3 + rand() * 6;
    tctx.strokeStyle = rand() > 0.5 ? dark : light;
    tctx.beginPath();
    tctx.moveTo(x, y);
    tctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    tctx.stroke();
  }
  const pat = ctx.createPattern(tile, 'repeat');
  patterns.set(key, pat);
  return pat;
}

// Reuse the paths as a clip plays or a layer moves. Resizing or changing shape rebuilds them.
export function clipPaper(
  ctx: CanvasRenderingContext2D,
  layer: Photo,
  tear: Tear,
  border: number,
  shadow?: { blur: number; offsetY: number; color: string } | null,
) {
  const { w, h, source, shape, borderColor } = layer;
  const key = [w, h, source, border, tear.edge, tear.depth, shape ?? ''].join('/');
  let mask = masks.get(layer);
  if (mask?.key !== key) {
    const path = (band: 0 | 1 | 2) => {
      const p = new Path2D();
      tracePaper(p, w, h, tear, source, border, band, shape);
      return p;
    };
    mask = { key, outline: path(0), fibres: path(1), image: path(2) };
    masks.set(layer, mask);
  }
  const palette = paperPalette(borderColor);
  ctx.fillStyle = palette.backing;
  if (shadow) {
    ctx.save();
    ctx.shadowBlur = shadow.blur;
    ctx.shadowOffsetY = shadow.offsetY;
    ctx.shadowColor = shadow.color;
    ctx.fill(mask.outline);
    ctx.restore();
  } else ctx.fill(mask.outline);

  ctx.clip(mask.outline);
  ctx.fillStyle = palette.pulp;
  ctx.fill(mask.fibres);

  const grain = paperGrain(ctx, palette.grainLight, palette.grainDark);
  if (grain) {
    ctx.fillStyle = grain;
    ctx.fill(mask.fibres);
  }

  // Delicate inner crease separates the photo emulsion from the exposed cotton core.
  ctx.save();
  ctx.strokeStyle = palette.crease;
  ctx.lineWidth = Math.max(1.5, Math.min(3.5, Math.min(w, h) * 0.004));
  ctx.lineJoin = 'round';
  ctx.stroke(mask.image);
  ctx.restore();

  ctx.clip(mask.image);
}
