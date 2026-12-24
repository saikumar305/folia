import { loopPicker } from './loop-picker.ts';
import { messages } from './messages.ts';
import { collections, shapes, type Shape, type StickerId } from '../core/art.ts';
import { caption, height, type Photo, type Layer } from '../core/model.ts';
import { fitArt } from '../editor/art.ts';
import type { Editor } from '../editor/editor.ts';
import { button } from './dom.ts';

function preview(id: StickerId | undefined, color: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 100;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.translate(50, 50);
  if (id) fitArt(ctx, id, 96, id === 'Tape' || id === 'Underline' ? 34 : 96);
  else ctx.fillRect(-48, -40, 96, 80);
  return canvas;
}

function section(panel: HTMLElement, title: string, className: string) {
  const group = document.createElement('fieldset');
  group.className = 'paper';
  const legend = document.createElement('legend');
  legend.textContent = title;
  const choices = document.createElement('div');
  choices.className = className;
  group.append(legend, choices);
  panel.append(group);
  return choices;
}

export function shapeControls(panel: HTMLElement, e: Editor, photo: Photo) {
  const group = section(panel, 'Shape', 'paper-options masks');
  for (const id of [undefined, ...(Object.keys(shapes) as Shape[])]) {
    const label = id ?? 'Original';
    const b = button(label, undefined, () => {
      if (id === photo.shape) return;
      e.change(() => {
        if (id) {
          delete photo.tear;
          photo.shape = id;
        } else delete photo.shape;
      });
    });
    b.prepend(preview(id, '#d6563e'));
    b.setAttribute('aria-label', 'Shape · ' + label);
    b.setAttribute('aria-pressed', String(photo.shape === id));
    group.append(b);
  }
}

export function stickerPicker(panel: HTMLElement, e: Editor, select: (l: Layer) => void) {
  function add(layer: Layer) {
    e.insert(layer);
    select(layer);
  }
  const picker = document.createElement('select');
  picker.setAttribute('aria-label', 'Sticker collection');
  picker.className = 'sticker-filter';
  const names = [
    'All stickers',
    'Animated GIFs',
    ...Object.keys(collections),
    'Text bubbles',
    'Classics',
  ];
  for (const name of names) picker.add(new Option(name, name));
  panel.append(picker);
  loopPicker(section(panel, 'Animated GIFs', 'grid stickers loops'), e, add);
  const y = height(e.project) / 2;
  for (const [name, items] of Object.entries(collections)) {
    const group = section(panel, name, 'grid stickers');
    const doodle = name === 'Doodle arrows';
    const palette =
      doodle || name === 'Arrows' ? ['#292635'] : ['#ee5143', '#f5ae28', '#7363cb', '#16877c'];
    for (const [i, design] of (Object.keys(items) as StickerId[]).entries()) {
      const color = palette[i % palette.length];
      const wide = design === 'Tape' || design === 'Underline';
      const b = button(
        design,
        undefined,
        () =>
          add({
            kind: 'sticker',
            design,
            color,
            x: e.center,
            y,
            w: doodle ? 420 : wide ? 400 : 265,
            h: doodle ? (design === 'Wiggle' ? 240 : 440) : wide ? 140 : 265,
            angle: 0,
          }),
        true,
      );
      b.append(preview(design, color));
      group.append(b);
    }
  }
  const bubbles = document.createElement('div');
  bubbles.className = 'bubble-pack';
  panel.append(bubbles);
  messages(bubbles, e, select);
  const group = section(panel, 'Classics', 'grid stickers');
  for (const symbol of ['☼', '✿', '♡', '★', '✧', '☺', '♫', '✈', '❀']) {
    const b = button(symbol, undefined, () =>
      add(caption(symbol, e.center, y, 265, 265, 'Arial', '#ffd353')),
    );
    b.style.font = '26px Arial';
    group.append(b);
  }

  const packs = panel.querySelectorAll<HTMLElement>('fieldset,.bubble-pack');
  picker.onchange = () => {
    for (const pack of packs)
      pack.hidden =
        picker.selectedIndex !== 0 && pack.querySelector('legend,h3')?.textContent !== picker.value;
  };
}
