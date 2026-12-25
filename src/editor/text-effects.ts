import { waveLayout } from '../core/text-effects.ts';
import { fontSpec } from '../core/typography.ts';
import type { Caption } from '../core/model.ts';

const cache = new WeakMap<Caption, Map<string, ReturnType<typeof waveLayout>>>();
function positions(ctx: CanvasRenderingContext2D, l: Caption, line: string) {
  const key = JSON.stringify([line, l.font, l.cycles, l.spacing]);
  let entries = cache.get(l);
  if (!entries || entries.size > 100) {
    entries = new Map();
    cache.set(l, entries);
  }
  let result = entries.get(key);
  if (!result) {
    ctx.font = fontSpec(l.font, 100);
    result = waveLayout(line, l.cycles ?? 1, (s) => ctx.measureText(s).width, l.spacing);
    entries.set(key, result);
  }
  return result;
}

export function paintLine(
  ctx: CanvasRenderingContext2D,
  l: Caption,
  line: string,
  y: number,
  width: number,
  size: number,
) {
  if (!line) return;
  const amount = (l.wave ?? 0) / 100;
  const effect = l.effect ?? 'Plain';
  const align = l.align ?? 'center';
  const anchor = (drawn: number) =>
    align === 'left' ? (-width + drawn) / 2 : align === 'right' ? (width - drawn) / 2 : 0;
  if (!amount && !l.spacing && effect === 'Plain') {
    ctx.save();
    ctx.font = fontSpec(l.font, size);
    const natural = ctx.measureText(line).width;
    const scale = Math.min(1, width / (natural || 1));
    ctx.textAlign = 'center';
    ctx.translate(anchor(natural * scale), y);
    ctx.scale(scale, scale);
    ctx.fillStyle = l.color;
    ctx.fillText(line, 0, 0);
    ctx.restore();
    return;
  }
  ctx.save();
  const layout = amount || l.spacing ? positions(ctx, l, line) : undefined;
  const amplitude = size * amount * 0.31;
  const em = size * (1 - amount * 0.48) * (effect === 'Plain' ? 1 : 0.89);
  ctx.font = fontSpec(l.font, em);
  const natural = layout ? (layout.width * em) / 100 : ctx.measureText(line).width;
  const scale = Math.min(1, (width * (effect === 'Plain' ? 1 : 0.94)) / (natural || 1));
  ctx.textAlign = 'center';
  ctx.translate(anchor(natural * scale), y);
  ctx.scale(scale, scale);
  const accent = l.accent ?? '#ffffff';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = em * 0.105;
  // Paint entire passes in order so adjacent letters do not cover one another.
  function pass(color: string, dx = 0, dy = 0, stroke = false) {
    if (stroke) ctx.strokeStyle = color;
    else ctx.fillStyle = color;
    function mark(text: string) {
      if (stroke) ctx.strokeText(text, dx, dy);
      else ctx.fillText(text, dx, dy);
    }
    if (!layout) {
      mark(line);
      return;
    }
    for (const glyph of layout.glyphs) {
      ctx.save();
      ctx.translate((glyph.x * em) / 100, amplitude * glyph.y);
      ctx.rotate(
        Math.max(-0.42, Math.min(0.42, Math.atan((amplitude * glyph.slope) / (natural || 1)))),
      );
      mark(glyph.value);
      ctx.restore();
    }
  }
  switch (effect) {
    case 'Hollow':
      ctx.lineWidth = em * 0.032;
      pass(l.color, 0, 0, true);
      ctx.restore();
      return;
    case 'Outline':
      pass(accent, 0, 0, true);
      break;
    case 'Shadow':
      pass(accent, em * 0.055, em * 0.075);
      break;
    case 'Split':
      pass(accent, -em * 0.055, 0);
      pass('#ff485d', em * 0.055, 0);
      break;
    case 'Retro':
      for (let i = 6; i > 0; i--) pass(accent, -em * i * 0.012, em * i * 0.017);
      break;
    case 'Glow': {
      const matrix = ctx.getTransform();
      ctx.shadowBlur = em * 0.14 * Math.hypot(matrix.c, matrix.d);
      ctx.shadowColor = accent;
      pass(l.color);
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';
      break;
    }
  }
  pass(l.color);
  ctx.restore();
}
