import type { Shape } from '../core/art.ts';
import { edges, defaultDepth, paperPalette, tracePaper, type PaperEdge } from '../core/paper.ts';
import type { Photo } from '../core/model.ts';
import { fitArt } from '../editor/art.ts';
import type { Editor } from '../editor/editor.ts';
import { button } from './dom.ts';

function swatch(edge: PaperEdge, shape?: Shape, borderColor?: string) {
  const preview = document.createElement('canvas');
  preview.width = 120;
  preview.height = 90;
  preview.setAttribute('aria-hidden', 'true');
  const ctx = preview.getContext('2d')!;
  ctx.translate(60, 45);
  const w = 392;
  const h = 280;
  const gradient = ctx.createLinearGradient(-46, -30, 40, 32);
  gradient.addColorStop(0, '#f4ad70');
  gradient.addColorStop(1, '#c04933');
  if (edge === 'Off') {
    ctx.fillStyle = gradient;
    if (shape) fitArt(ctx, shape, 98, 70);
    else ctx.fillRect(-49, -35, 98, 70);
    return preview;
  }
  const palette = paperPalette(borderColor);
  ctx.save();
  ctx.scale(0.25, 0.25);
  const path = (band: 0 | 1 | 2) => {
    const p = new Path2D();
    tracePaper(p, w, h, { edge, depth: 92 }, 'paper', 0, band, shape);
    return p;
  };
  const outline = path(0);
  const fibres = path(1);
  const image = path(2);
  ctx.save();
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.shadowColor = 'rgba(24, 18, 12, 0.42)';
  ctx.fillStyle = palette.outer;
  ctx.fill(outline);
  ctx.restore();
  ctx.clip(outline);
  ctx.fillStyle = palette.backing;
  ctx.fill(fibres);
  ctx.clip(image);
  ctx.fillStyle = gradient;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore();
  return preview;
}

export function paperControls(panel: HTMLElement, e: Editor, l: Photo) {
  const group = document.createElement('fieldset');
  group.className = 'paper';
  const legend = document.createElement('legend');
  legend.textContent = 'Torn paper';
  const choices = document.createElement('div');
  choices.className = 'paper-options';
  for (const edge of edges) {
    const b = button(edge, undefined, () => {
      if ((l.tear?.edge ?? 'Off') === edge) return;
      e.change(() => {
        if (edge === 'Off') delete l.tear;
        else l.tear = { edge, depth: l.tear?.depth ?? defaultDepth };
      });
    });
    b.prepend(swatch(edge, l.shape, l.borderColor));
    b.setAttribute('aria-label', 'Torn paper · ' + edge);
    b.setAttribute('aria-pressed', String((l.tear?.edge ?? 'Off') === edge));
    choices.append(b);
  }
  group.append(legend, choices);
  panel.append(group);
}
