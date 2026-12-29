import { slideColor } from '../core/backgrounds.ts';
import { isRichSticker } from '../core/sticker-packs.ts';
import { drawLoop } from './motion.ts';
import { drawText } from './lettering.ts';
import { fitArt } from './art.ts';
import { paperShadow } from '../core/paper.ts';
import { clipPaper } from './paper.ts';
import {
  clamp,
  height,
  shadowMetrics,
  WIDTH,
  type Layer,
  type Project,
  type Photo,
} from '../core/model.ts';
import { crop, extent } from '../core/geometry.ts';
import type { Images } from '../services/images.ts';

type Source = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | OffscreenCanvas;
export type Frames = Map<Photo, Source>;
let layerBuffer: HTMLCanvasElement | undefined;

export function needsComposite(layer: Layer, alpha: number) {
  if (alpha <= 0 || alpha >= 1) return false;
  if (layer.kind === 'sticker') return !layer.motion && isRichSticker(layer.design);
  if (layer.kind === 'photo') return layer.border > 0 || Boolean(layer.tear || layer.shadow);
  return Boolean(layer.box || (layer.effect && layer.effect !== 'Plain') || (layer.wave ?? 0) > 0);
}

function drawPhoto(ctx: CanvasRenderingContext2D, l: Photo, image: Source) {
  const border = Math.min(l.border, Math.min(l.w, l.h) / 4);
  const borderColor = l.borderColor ?? '#ffffff';
  const matrix = ctx.getTransform();
  const scale = Math.hypot(matrix.c, matrix.d);
  const shadow = l.tear ? paperShadow(l.shadow, scale) : shadowMetrics(l.shadow, scale);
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
  if (l.tear) clipPaper(ctx, l, l.tear, border, shadow);
  else if (l.shape) {
    if (border || shadow) {
      ctx.fillStyle = border ? borderColor : '#ffffff';
      paintFrame(() => fitArt(ctx, l.shape!, l.w, l.h));
    }
    fitArt(ctx, l.shape, l.w - 2 * border, l.h - 2 * border, true);
  } else if (border || shadow) {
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

function paintLayer(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  images: Images,
  frames: Frames | undefined,
  time: number,
) {
  if (layer.kind === 'photo') {
    if (!layer.source) return;
    const image = frames?.get(layer) ?? images.get(layer.source);
    if (image) drawPhoto(ctx, layer, image);
  } else if (layer.kind === 'sticker') {
    ctx.fillStyle = layer.color;
    if (layer.motion) drawLoop(ctx, layer.motion, layer.w, layer.h, time);
    else fitArt(ctx, layer.design, layer.w, layer.h);
  } else drawText(ctx, layer);
}

// Composite multi-pass layers at full opacity onto a reusable layer-sized surface
// so bordered photos, torn paper, bubbles, and text effects apply alpha only once.
function paintComposited(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  alpha: number,
  images: Images,
  frames: Frames | undefined,
  time: number,
) {
  const pad =
    layer.kind === 'text'
      ? Math.ceil(Math.max(layer.w, layer.h) * 0.45)
      : layer.kind === 'photo'
        ? Math.max(layer.tear ? 24 : 0, layer.shadow ? Math.ceil((180 * layer.shadow) / 100) : 0)
        : Math.ceil(Math.max(layer.w, layer.h) * 0.2);
  const r = extent(layer);
  const boxW = 2 * (r.x + pad);
  const boxH = 2 * (r.y + pad);
  const matrix = ctx.getTransform();
  const scaleX = Math.max(0.01, Math.hypot(matrix.a, matrix.b));
  const scaleY = Math.max(0.01, Math.hypot(matrix.c, matrix.d));
  const rawW = boxW * scaleX;
  const rawH = boxH * scaleY;
  const fit = Math.min(1, 4096 / Math.max(1, rawW), 4096 / Math.max(1, rawH));
  const pw = Math.max(1, Math.ceil(rawW * fit));
  const ph = Math.max(1, Math.ceil(rawH * fit));
  const surface = (layerBuffer ??= document.createElement('canvas'));
  if (surface.width !== pw) surface.width = pw;
  if (surface.height !== ph) surface.height = ph;
  const sctx = surface.getContext('2d')!;
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, pw, ph);
  sctx.save();
  sctx.globalAlpha = 1;
  sctx.imageSmoothingQuality = 'high';
  sctx.setTransform(pw / boxW, 0, 0, ph / boxH, pw / 2, ph / 2);
  sctx.rotate((layer.angle * Math.PI) / 180);
  if (layer.flipX || layer.flipY) sctx.scale(layer.flipX ? -1 : 1, layer.flipY ? -1 : 1);
  paintLayer(sctx, layer, images, frames, time);
  sctx.restore();
  ctx.globalAlpha = alpha;
  ctx.drawImage(surface, 0, 0, pw, ph, -boxW / 2, -boxH / 2, boxW, boxH);
}

/** Conservative horizontal bounds for tile rendering; text effects may overflow their frame. */
export function intersectsSlide(layer: Layer, slide: number) {
  if (layer.kind === 'text') return true;
  const padding =
    layer.kind === 'photo'
      ? Math.max(layer.tear ? 24 : 0, ((layer.shadow ?? 0) * 180) / 100)
      : Math.max(layer.w, layer.h) * 0.2;
  const radius = extent(layer).x + padding;
  return layer.x + radius >= slide * WIDTH && layer.x - radius <= (slide + 1) * WIDTH;
}

// Preview and export use identical transforms. Render just one tile on export.
export function render(
  surface: HTMLCanvasElement,
  p: Project,
  images: Images,
  slide?: number,
  frames?: Frames,
  time = 0,
) {
  const ctx = surface.getContext('2d')!;
  const columns = slide === undefined ? p.count : 1;
  ctx.resetTransform();
  for (let i = 0; i < columns; i++) {
    const left = Math.round((i * surface.width) / columns);
    const index = slide ?? i;
    const base = slideColor(p, index);
    const end = p.gradientEnds?.[index];
    if (end) {
      const gradient = ctx.createLinearGradient(0, 0, 0, surface.height);
      gradient.addColorStop(0, base);
      gradient.addColorStop(1, end);
      ctx.fillStyle = gradient;
    } else ctx.fillStyle = base;
    ctx.fillRect(left, 0, Math.round(((i + 1) * surface.width) / columns) - left, surface.height);
  }
  ctx.setTransform(surface.width / (columns * WIDTH), 0, 0, surface.height / height(p), 0, 0);
  ctx.translate(-(slide ?? 0) * WIDTH, 0);
  ctx.imageSmoothingQuality = 'high';
  for (const layer of p.layers) {
    if (layer.hidden || (slide !== undefined && !intersectsSlide(layer, slide))) continue;
    const alpha = clamp(layer.opacity ?? 1, 0, 1);
    if (alpha <= 0) continue;
    ctx.save();
    ctx.translate(layer.x, layer.y);
    if (needsComposite(layer, alpha)) {
      paintComposited(ctx, layer, alpha, images, frames, time);
    } else {
      ctx.rotate((layer.angle * Math.PI) / 180);
      if (layer.flipX || layer.flipY) ctx.scale(layer.flipX ? -1 : 1, layer.flipY ? -1 : 1);
      ctx.globalAlpha = alpha;
      paintLayer(ctx, layer, images, frames, time);
    }
    ctx.restore();
  }
}
