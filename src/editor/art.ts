import { trails, stickers, type StickerId } from '../core/art.ts';
import type { Layer, Point } from '../core/model.ts';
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

export function hitLayer(layer: Layer, point: Point) {
  if (!contains(layer, point)) return false;
  if (layer.kind !== 'photo' || !layer.shape) return true;
  const local = rotate({ x: point.x - layer.x, y: point.y - layer.y }, -layer.angle);
  return hitContext().isPointInPath(
    artwork(layer.shape),
    50 + (100 * local.x) / layer.w,
    50 + (100 * local.y) / layer.h,
  );
}

let context: CanvasRenderingContext2D | undefined;
function hitContext() {
  return (context ??= document.createElement('canvas').getContext('2d')!);
}
