import { drawText } from './lettering.ts';
import { fitArt } from './art.ts';
import { clipPaper } from './paper.ts';
import { height, shadowMetrics, WIDTH, type Project, type Photo } from '../core/model.ts';
import { crop } from '../core/geometry.ts';
import type { Images } from '../services/images.ts';

type Source = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | OffscreenCanvas;
export type Frames = Map<Photo, Source>;
function drawPhoto(ctx: CanvasRenderingContext2D, l: Photo, image: Source) {
  const border = Math.min(l.border, Math.min(l.w, l.h) / 4);
  const borderColor = l.borderColor ?? '#ffffff';
  const matrix = ctx.getTransform();
  const shadow = shadowMetrics(l.shadow, Math.hypot(matrix.c, matrix.d));
  const paintFrame = (draw: () => void) => {
    if (shadow) {
      ctx.save();
      ctx.shadowBlur = shadow.blur;
      ctx.shadowOffsetY = shadow.offsetY;
      ctx.shadowColor = shadow.color;
      draw();
      ctx.restore();
    } else draw();
  };
  if (l.shape) {
    if (border || shadow) {
      ctx.fillStyle = border ? borderColor : '#ffffff';
      paintFrame(() => fitArt(ctx, l.shape!, l.w, l.h));
    }
    fitArt(ctx, l.shape, l.w - 2 * border, l.h - 2 * border, true);
  } else if (l.tear) clipPaper(ctx, l, l.tear, border, shadow);
  else if (border || shadow) {
    ctx.fillStyle = border ? borderColor : '#ffffff';
    paintFrame(() => ctx.fillRect(-l.w / 2, -l.h / 2, l.w, l.h));
  }
  const w = l.w - 2 * border,
    h = l.h - 2 * border;
  const { sx, sy, sw, sh } = crop(
    'videoWidth' in image
      ? image.videoWidth
      : 'naturalWidth' in image
        ? image.naturalWidth
        : image.width,
    'videoHeight' in image
      ? image.videoHeight
      : 'naturalHeight' in image
        ? image.naturalHeight
        : image.height,
    w,
    h,
    l.zoom,
    l.focusX,
    l.focusY,
  );
  ctx.drawImage(image, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
}
// Preview and export use identical transforms. Render just one tile on export.
export function render(
  surface: HTMLCanvasElement,
  p: Project,
  images: Images,
  slide?: number,
  frames?: Frames,
) {
  const ctx = surface.getContext('2d')!;
  const columns = slide === undefined ? p.count : 1;
  ctx.setTransform(surface.width / (columns * WIDTH), 0, 0, surface.height / height(p), 0, 0);
  ctx.fillStyle = p.background;
  ctx.fillRect(0, 0, columns * WIDTH, height(p));
  ctx.translate(-(slide ?? 0) * WIDTH, 0);
  ctx.imageSmoothingQuality = 'high';
  for (const layer of p.layers) {
    ctx.save();
    ctx.translate(layer.x, layer.y);
    ctx.rotate((layer.angle * Math.PI) / 180);
    if (layer.kind === 'photo') {
      const image = frames?.get(layer) ?? images.get(layer.source);
      if (image) drawPhoto(ctx, layer, image);
    } else if (layer.kind === 'sticker') {
      ctx.fillStyle = layer.color;
      fitArt(ctx, layer.design, layer.w, layer.h);
    } else drawText(ctx, layer);
    ctx.restore();
  }
}
