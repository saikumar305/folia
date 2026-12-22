import { effectPicker } from './text-effects.ts';
import { fonts as typefaces, fontSpec, boxes, isBox, type Typeface } from '../core/typography.ts';
import { shapeControls } from './art-controls.ts';
import { paperControls } from './paper-controls.ts';
import { clipControls } from './video-controls.ts';
import type { Editor } from '../editor/editor.ts';
import { button } from './dom.ts';
import { caption, height, WIDTH } from '../core/model.ts';

function field(title: string, input: HTMLElement) {
  const row = document.createElement('label');
  row.className = 'field';
  row.append(title, input);
  return row;
}
export function color(
  editor: Editor,
  value: string,
  set: (value: string) => void,
  label = 'Color',
) {
  const input = document.createElement('input');
  input.type = 'color';
  input.value = value;
  input.oninput = () => {
    editor.begin();
    set(input.value);
    editor.paint();
  };
  input.onchange = () => editor.commit();
  return field(label, input);
}

export function inspector(panel: HTMLElement, e: Editor, replace: () => void) {
  const l = e.selected;
  if (!l) return;
  function slider(name: string, value: number, min: number, max: number, set: (v: number) => void) {
    const input = document.createElement('input');
    input.type = 'range';
    input.setAttribute('aria-label', name);
    input.min = String(min);
    input.max = String(max);
    input.value = String(value);
    const output = document.createElement('output');
    output.textContent = input.value;
    const label = field(name, input);
    label.append(output);
    input.oninput = () => {
      e.begin();
      set(+input.value);
      output.textContent = input.value;
      e.paint();
    };
    input.onchange = () => e.commit();
    panel.append(label);
  }
  if (l.kind === 'text') {
    const input = l.box ? document.createElement('textarea') : document.createElement('input');
    input.value = l.value;
    input.maxLength = 100;
    input.setAttribute('aria-label', 'Caption');
    input.oninput = () => {
      e.begin();
      l.value = input.value;
      e.paint();
    };
    input.onchange = () => e.commit();
    const fonts = document.createElement('select');
    for (const f of typefaces) {
      const option = new Option(f, f, false, l.font === f);
      option.style.font = fontSpec(f, 17);
      fonts.add(option);
    }
    fonts.style.font = fontSpec(l.font, 17);
    fonts.onchange = () => e.change(() => (l.font = fonts.value as Typeface));
    panel.append(
      input,
      field('Typeface', fonts),
      color(e, l.color, (v) => (l.color = v), l.box ? 'Text color' : 'Color'),
    );
    slider('Wave height', l.wave ?? 0, 0, 100, (v) => (l.wave = v));
    if (l.wave) slider('Waves', l.cycles ?? 1, 1, 4, (v) => (l.cycles = v));
    effectPicker(panel, e, l);
    if (l.effect && l.effect !== 'Plain')
      panel.append(color(e, l.accent ?? '#ffffff', (v) => (l.accent = v), 'Effect color'));
    const box = l.box;
    if (box) {
      const styles = document.createElement('select');
      styles.setAttribute('aria-label', 'Bubble');
      for (const name of Object.keys(boxes))
        styles.add(new Option(name, name, false, box.style === name));
      styles.onchange = () => {
        const style = styles.value;
        if (isBox(style)) e.change(() => (box.style = style));
      };
      panel.append(
        field('Bubble', styles),
        color(e, box.fill, (v) => (box.fill = v), 'Fill color'),
      );
    }
  } else if (l.kind === 'sticker') {
    if (l.design === 'Bubble')
      panel.append(
        button('Add text', undefined, () => {
          const { x, y, w, h, angle, color: fill } = l;
          const brightness = [1, 3, 5].map((start) => parseInt(fill.slice(start, start + 2), 16));
          const ink =
            brightness[0] * 0.299 + brightness[1] * 0.587 + brightness[2] * 0.114 > 150
              ? '#292635'
              : '#ffffff';
          const message = caption('Your text', x, y, w, h, 'Fredoka', ink);
          message.angle = angle;
          message.box = { style: 'Speech', fill };
          e.change(() => {
            const index = e.project.layers.indexOf(l);
            if (index < 0) return;
            e.project.layers[index] = message;
            e.selected = message;
          });
          panel.querySelector('textarea')?.select();
        }),
      );
    panel.append(color(e, l.color, (v) => (l.color = v)));
  } else {
    shapeControls(panel, e, l);
    const clip = e.images.get(l.source)?.clip;
    paperControls(panel, e, l);
    const tear = l.tear;
    if (tear) slider('Tear depth', tear.depth, 1, 100, (v) => (tear.depth = v));
    if (clip) clipControls(panel, e, l, clip);
    panel.append(button('Replace media', 'Replace', replace));
    slider('Crop %', l.zoom * 100, 100, 400, (v) => (l.zoom = v / 100));
    slider('Focus X', l.focusX * 100, 0, 100, (v) => (l.focusX = v / 100));
    slider('Focus Y', l.focusY * 100, 0, 100, (v) => (l.focusY = v / 100));
    slider('Border', l.border, 0, 90, (v) => (l.border = v));
  }
  slider('Opacity %', Math.round((l.opacity ?? 1) * 100), 0, 100, (v) => {
    if (v >= 100) delete l.opacity;
    else l.opacity = v / 100;
  });
  const toggles = document.createElement('div');
  toggles.className = 'layer-toggles';
  const flipH = button('Flip H', 'FlipHorizontal2', () =>
    e.change(() => {
      if (l.flipX) delete l.flipX;
      else l.flipX = true;
    }),
  );
  flipH.setAttribute('aria-pressed', String(Boolean(l.flipX)));
  flipH.disabled = Boolean(l.locked);
  const flipV = button('Flip V', 'FlipVertical2', () =>
    e.change(() => {
      if (l.flipY) delete l.flipY;
      else l.flipY = true;
    }),
  );
  flipV.setAttribute('aria-pressed', String(Boolean(l.flipY)));
  flipV.disabled = Boolean(l.locked);
  const lock = button(l.locked ? 'Unlock' : 'Lock', l.locked ? 'Unlock' : 'Lock', () =>
    e.change(() => {
      if (l.locked) delete l.locked;
      else l.locked = true;
    }),
  );
  lock.setAttribute('aria-pressed', String(Boolean(l.locked)));
  const hide = button(l.hidden ? 'Show' : 'Hide', l.hidden ? 'Eye' : 'EyeOff', () =>
    e.change(() => {
      if (l.hidden) delete l.hidden;
      else l.hidden = true;
    }),
  );
  hide.setAttribute('aria-pressed', String(Boolean(l.hidden)));
  toggles.append(flipH, flipV, lock, hide);
  panel.append(toggles);

  const locked = Boolean(l.locked);
  const appendSlider = (
    name: string,
    value: number,
    min: number,
    max: number,
    set: (v: number) => void,
  ) => {
    slider(name, value, min, max, set);
    const input = panel.lastElementChild?.querySelector('input');
    if (input && locked) input.disabled = true;
  };
  appendSlider('Width', l.w, 30, Math.max(l.w, WIDTH * e.project.count), (v) => (l.w = v));
  appendSlider('Height', l.h, 20, Math.max(l.h, height(e.project) * 2), (v) => (l.h = v));
  appendSlider('Angle', l.angle, -180, 180, (v) => (l.angle = v));
  appendSlider('X', l.x, 0, e.project.count * WIDTH, (v) => (l.x = v));
  appendSlider('Y', l.y, 0, height(e.project), (v) => (l.y = v));

  const center = button('Center on slide', 'AlignCenter', () => e.layerAction('center'));
  const front = button('Bring to front', 'BringToFront', () => e.layerAction('front'));
  const back = button('Send to back', 'SendToBack', () => e.layerAction('back'));
  const duplicate = button('Duplicate layer', 'Copy', () => e.layerAction('duplicate'));
  const remove = button('Delete layer', 'Trash2', () => e.layerAction('remove'));
  for (const b of [center, front, back, remove]) b.disabled = locked;
  panel.append(center, front, back, duplicate, remove);
}
