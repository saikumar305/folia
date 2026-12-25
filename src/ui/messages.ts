import { caption, height, type Layer } from '../core/model.ts';
import { boxes, fontSpec, type BoxStyle } from '../core/typography.ts';
import { drawBox } from '../editor/lettering.ts';
import type { Editor } from '../editor/editor.ts';
import { button } from './dom.ts';

export function messages(panel: HTMLElement, e: Editor, select: (l: Layer) => void) {
  const title = document.createElement('h3');
  title.textContent = 'Text bubbles';
  const group = document.createElement('div');
  group.className = 'grid messages';
  const fills = ['#fffdf5', '#ffe39c', '#fffdf5', '#cce9ff', '#f8cadc', '#def2c8'];
  (Object.keys(boxes) as BoxStyle[]).forEach((style, i) => {
    const fill = fills[i];
    const item = button(style, undefined, () => {
      const layer = caption(
        'Your text',
        e.center,
        height(e.project) / 2,
        620,
        390,
        'Fredoka',
        '#292635',
      );
      layer.box = { style, fill };
      e.insert(layer);
      select(layer);
      const input = document.querySelector<HTMLTextAreaElement>('#panel textarea');
      input?.focus({ preventScroll: true });
      input?.select();
    });
    const canvas = document.createElement('canvas');
    canvas.width = 152;
    canvas.height = 100;
    const ctx = canvas.getContext('2d')!;
    ctx.translate(76, 50);
    drawBox(ctx, style, fill, 148, 96);
    ctx.font = fontSpec('Fredoka', 32);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Aa', 0, 96 * (boxes[style].center - 0.5));
    item.prepend(canvas);
    group.append(item);
  });
  panel.append(title, group);
}
