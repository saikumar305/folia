import { shapeControls } from './art-controls.ts';
import { paperControls } from './paper-controls.ts';
import { clipControls } from './video-controls.ts';
import type { Editor } from '../editor/editor.ts';
import { button } from './dom.ts';
import { height, WIDTH } from '../core/model.ts';

function field(title: string, input: HTMLElement) {
  const row = document.createElement('label');
  row.className = 'field';
  row.append(title, input);
  return row;
}
export function color(editor: Editor, value: string, set: (value: string) => void) {
  const input = document.createElement('input');
  input.type = 'color';
  input.value = value;
  input.oninput = () => {
    editor.begin();
    set(input.value);
    editor.paint();
  };
  input.onchange = () => editor.commit();
  return field('Color', input);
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
    const input = document.createElement('input');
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
    for (const f of ['italic Georgia', 'Georgia', 'Arial', 'bold Arial', 'monospace']) {
      fonts.add(new Option(f, f, false, l.font === f));
    }
    fonts.onchange = () => e.change(() => (l.font = fonts.value));
    panel.append(
      input,
      field('Typeface', fonts),
      color(e, l.color, (v) => (l.color = v)),
    );
  } else if (l.kind === 'sticker') {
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
  slider('Width', l.w, 30, Math.max(l.w, WIDTH * e.project.count), (v) => (l.w = v));
  slider('Height', l.h, 20, Math.max(l.h, height(e.project) * 2), (v) => (l.h = v));
  slider('Angle', l.angle, -180, 180, (v) => (l.angle = v));
  slider('X', l.x, 0, e.project.count * WIDTH, (v) => (l.x = v));
  slider('Y', l.y, 0, height(e.project), (v) => (l.y = v));
  panel.append(
    button('Center on slide', 'AlignCenter', () => e.layerAction('center')),
    button('Bring to front', 'BringToFront', () => e.layerAction('front')),
    button('Send to back', 'SendToBack', () => e.layerAction('back')),
    button('Duplicate layer', 'Copy', () => e.layerAction('duplicate')),
    button('Delete layer', 'Trash2', () => e.layerAction('remove')),
  );
}
