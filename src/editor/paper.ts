import type { Photo } from '../core/model.ts';
import { paperPalette, tracePaper, type Tear } from '../core/paper.ts';

type Mask = { key: string; outline: Path2D; fibres: Path2D; image: Path2D };
const masks = new WeakMap<Photo, Mask>();
const patterns = new Map<string, CanvasPattern | null>();

function paperGrain(ctx: CanvasRenderingContext2D, light: string, dark: string) {
  const key = `${light}|${dark}`;
  if (patterns.has(key)) return patterns.get(key) ?? null;
  const size = 128;
  const tile = document.createElement('canvas');
  tile.width = tile.height = size;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  let s = 1337;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  // Soft rag-paper mottling patches for organic surface depth.
  for (let i = 0; i < 64; i++) {
    tctx.fillStyle = rand() > 0.5 ? dark : light;
    tctx.globalAlpha = 0.28;
    const r = 4 + rand() * 14;
    tctx.beginPath();
    tctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
    tctx.fill();
  }
  tctx.globalAlpha = 1;
  // Fine cotton speckles.
  for (let i = 0; i < 420; i++) {
    tctx.fillStyle = rand() > 0.45 ? dark : light;
    tctx.fillRect(rand() * size, rand() * size, 1 + rand() * 1.4, 1 + rand() * 1.2);
  }
  // Tiny stray curved paper fibre wisps.
  tctx.lineWidth = 0.7;
  for (let i = 0; i < 56; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const a = rand() * Math.PI * 2;
    const len = 3 + rand() * 8;
    const bend = (rand() - 0.5) * 3;
    const mx = x + Math.cos(a) * len * 0.5 - Math.sin(a) * bend;
    const my = y + Math.sin(a) * len * 0.5 + Math.cos(a) * bend;
    tctx.strokeStyle = rand() > 0.5 ? dark : light;
    tctx.beginPath();
    tctx.moveTo(x, y);
    tctx.quadraticCurveTo(mx, my, x + Math.cos(a) * len, y + Math.sin(a) * len);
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
  // Outer bright fibrous cotton lip casts the natural lift shadow cleanly off dark or light backdrops.
  ctx.fillStyle = palette.outer;
  if (shadow) {
    ctx.save();
    ctx.shadowBlur = shadow.blur;
    ctx.shadowOffsetY = shadow.offsetY;
    ctx.shadowColor = shadow.color;
    ctx.fill(mask.outline);
    ctx.restore();
  } else ctx.fill(mask.outline);

  ctx.clip(mask.outline);
  // Warm backing rim revealed along the inner shoulder of the tear.
  ctx.fillStyle = palette.backing;
  ctx.fill(mask.fibres);

  const grain = paperGrain(ctx, palette.grainLight, palette.grainDark);
  if (grain) {
    ctx.fillStyle = grain;
    ctx.fill(mask.outline);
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
