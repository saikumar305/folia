import { trails, stickers, type StickerId } from '../core/art.ts';
import { isRichSticker } from '../core/sticker-packs.ts';
import { drawRichSticker } from './sticker-art.ts';
import type { Frame, Layer, Point } from '../core/model.ts';
import { contains, rotate } from '../core/geometry.ts';

const paths = new Map<StickerId, Path2D>();
export function artwork(id: StickerId) {
  let path = paths.get(id);
  if (!path) {
    path = new Path2D(stickers[id]);
    paths.set(id, path);
  }
  return path;
}

// Restore only the transform so a clip remains active until the layer is done.
export function fitArt(
  ctx: CanvasRenderingContext2D,
  id: StickerId,
  w: number,
  h: number,
  clip = false,
) {
  const transform = ctx.getTransform();
  if (!clip && isRichSticker(id)) {
    drawRichSticker(ctx, id, w, h, String(ctx.fillStyle));
    ctx.setTransform(transform);
    return;
  }
  ctx.translate(-w / 2, -h / 2);
  ctx.scale(w / 100, h / 100);
  if (clip) ctx.clip(artwork(id));
  else if (Object.hasOwn(trails, id)) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.stroke(artwork(id));
  } else ctx.fill(artwork(id), 'evenodd');
  ctx.setTransform(transform);
}

export function shapePoint(layer: Frame, point: Point) {
  const local = rotate({ x: point.x - layer.x, y: point.y - layer.y }, -layer.angle);
  const x = layer.flipX ? -local.x : local.x;
  const y = layer.flipY ? -local.y : local.y;
  return { x: 50 + (100 * x) / layer.w, y: 50 + (100 * y) / layer.h };
}

export function hitLayer(layer: Layer, point: Point) {
  if (!contains(layer, point)) return false;
  if (layer.kind !== 'photo' || !layer.shape) return true;
  const p = shapePoint(layer, point);
  return hitContext().isPointInPath(artwork(layer.shape), p.x, p.y);
}

let context: CanvasRenderingContext2D | undefined;
function hitContext() {
  return (context ??= document.createElement('canvas').getContext('2d')!);
}
