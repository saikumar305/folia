import { paintLine } from './text-effects.ts';
import { boxes, fontSpec, type BoxStyle } from '../core/typography.ts';
import type { Caption } from '../core/model.ts';
import { waveLayout } from '../core/text-effects.ts';
import { wrapLines } from '../core/wrap.ts';

const outlines = new Map<BoxStyle, Path2D>();
export function drawBox(
  ctx: CanvasRenderingContext2D,
  style: BoxStyle,
  fill: string,
  w: number,
  h: number,
) {
  let outline = outlines.get(style);
  if (!outline) {
    outline = new Path2D(boxes[style].path);
    outlines.set(style, outline);
  }
  ctx.save();
  ctx.translate(-w / 2, -h / 2);
  ctx.scale(w / 100, h / 100);
  ctx.fillStyle = fill;
  ctx.fill(outline);
  ctx.strokeStyle = '#292635';
  ctx.lineWidth = 1.25;
  ctx.lineJoin = 'round';
  ctx.stroke(outline);
  ctx.restore();
}

type Layout = { key: string; size: number; lines: string[] };
const cache = new WeakMap<Caption, Layout>();
function fit(ctx: CanvasRenderingContext2D, l: Caption, w: number, h: number) {
  const key = JSON.stringify([l.font, l.value, l.spacing, w, h]);
  const previous = cache.get(l);
  if (previous?.key === key) return previous;
  ctx.font = fontSpec(l.font, 100);
  const widths = new Map<string, number>();
  function measure(value: string) {
    let width = widths.get(value);
    if (width === undefined) {
      width = l.spacing
        ? waveLayout(value, 1, (s) => ctx.measureText(s).width, l.spacing).width
        : ctx.measureText(value).width;
      widths.set(value, width);
    }
    return width;
  }
  let low = 0,
    high = h / 1.32;
  let lines = [l.value];
  for (let i = 0; i < 10; i++) {
    const size = (low + high) / 2;
    const candidate = wrapLines(l.value, (w * 100) / size, measure);
    if (candidate.length * size * 1.32 <= h) {
      lines = candidate;
      low = size;
    } else high = size;
  }
  const result = { key, size: low, lines };
  cache.set(l, result);
  return result;
}

export function drawText(ctx: CanvasRenderingContext2D, l: Caption) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = l.color;
  if (!l.box) {
    let wrap = l.value.includes('\n');
    if (!wrap && /\s/.test(l.value.trim())) {
      ctx.font = fontSpec(l.font, l.h);
      const natural = l.spacing
        ? (waveLayout(l.value, 1, (s) => ctx.measureText(s).width, l.spacing).width * l.h) / 100
        : ctx.measureText(l.value).width;
      wrap = natural > l.w * 1.35;
    }
    if (!wrap) {
      paintLine(ctx, l, l.value, 0, l.w, l.h);
      return;
    }
    const { size, lines } = fit(ctx, l, l.w, l.h);
    lines.forEach((line, i) =>
      paintLine(ctx, l, line, (i - (lines.length - 1) / 2) * size * 1.32, l.w, size),
    );
    return;
  }
  const { style, fill } = l.box;
  drawBox(ctx, style, fill, l.w, l.h);
  const box = boxes[style];
  const width = l.w * box.width;
  const { size, lines } = fit(ctx, l, width, l.h * box.height);
  const center = (box.center - 0.5) * l.h;
  lines.forEach((line, i) =>
    paintLine(ctx, l, line, center + (i - (lines.length - 1) / 2) * size * 1.32, width, size),
  );
}
