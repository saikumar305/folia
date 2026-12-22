import { edges, defaultDepth, tracePaper, type PaperEdge } from '../core/paper.ts';
import type { Photo } from '../core/model.ts';
import type { Editor } from '../editor/editor.ts';
import { button } from './dom.ts';

function swatch(edge: PaperEdge) {
  const preview = document.createElement('canvas');
  preview.width = 120;
  preview.height = 90;
  preview.setAttribute('aria-hidden', 'true');
  const ctx = preview.getContext('2d')!;
  ctx.translate(60, 45);
  const gradient = ctx.createLinearGradient(-48, -30, 40, 34);
  gradient.addColorStop(0, '#f4ad70');
  gradient.addColorStop(1, '#c04933');
  ctx.fillStyle = gradient;
  if (edge === 'Off') ctx.fillRect(-53, -38, 106, 76);
  else {
    ctx.scale(0.25, 0.25);
    tracePaper(ctx, 424, 304, { edge, depth: 100 }, 'paper', 0, 2);
    ctx.fill();
  }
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
        else {
          delete l.shape;
          l.tear = { edge, depth: l.tear?.depth ?? defaultDepth };
        }
      });
    });
    b.prepend(swatch(edge));
    b.setAttribute('aria-label', 'Torn paper · ' + edge);
    b.setAttribute('aria-pressed', String((l.tear?.edge ?? 'Off') === edge));
    choices.append(b);
  }
  group.append(legend, choices);
  panel.append(group);
}
