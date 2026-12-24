import type { Photo } from '../core/model.ts';
import { tracePaper, type Tear } from '../core/paper.ts';

type Mask = { key: string; outline: Path2D; fibres: Path2D; image: Path2D };
const masks = new WeakMap<Photo, Mask>();

// Reuse the paths as a clip plays or a layer moves. Resizing rebuilds them.
export function clipPaper(
  ctx: CanvasRenderingContext2D,
  layer: Photo,
  tear: Tear,
  border: number,
  shadow?: { blur: number; offsetY: number; color: string } | null,
) {
  const { w, h, source } = layer;
  const key = [w, h, source, border, tear.edge, tear.depth].join('/');
  let mask = masks.get(layer);
  if (mask?.key !== key) {
    const path = (band: 0 | 1 | 2) => {
      const shape = new Path2D();
      tracePaper(shape, w, h, tear, source, border, band);
      return shape;
    };
    mask = { key, outline: path(0), fibres: path(1), image: path(2) };
    masks.set(layer, mask);
  }
  ctx.fillStyle = '#e6dfd2';
  if (shadow) {
    ctx.save();
    ctx.shadowBlur = shadow.blur;
    ctx.shadowOffsetY = shadow.offsetY;
    ctx.shadowColor = shadow.color;
    ctx.fill(mask.outline);
    ctx.restore();
  } else ctx.fill(mask.outline);
  ctx.clip(mask.outline);
  ctx.fillStyle = '#fffdf8';
  ctx.fill(mask.fibres);
  ctx.clip(mask.image);
}
