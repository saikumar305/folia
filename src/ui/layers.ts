import type { Layer } from '../core/model.ts';
import type { Editor } from '../editor/editor.ts';
import { button, toast } from './dom.ts';
import { bindLayerDrag } from './layer-drag.ts';

const actions = {
  front: ['Bring to front', 'BringToFront', 'Front'],
  back: ['Send to back', 'SendToBack', 'Back'],
  forward: ['Move forward', 'ArrowUp', 'Forward'],
  backward: ['Move backward', 'ArrowDown', 'Backward'],
} as const;

export function orderButton(e: Editor, action: keyof typeof actions, compact = false) {
  const [label, icon, short] = actions[action];
  const control = button(label, icon, () => e.layerAction(action), compact);
  if (compact) control.append(short);
  control.dataset.direction = action === 'front' || action === 'forward' ? 'up' : 'down';
  updateButton(control, e);
  return control;
}
function updateButton(control: HTMLButtonElement, e: Editor) {
  const layers = e.project.layers;
  const index = e.selected ? layers.indexOf(e.selected) : -1;
  control.disabled =
    index < 0 || index === (control.dataset.direction === 'up' ? layers.length - 1 : 0);
}
export function updateOrderButtons(toolbar: HTMLElement, e: Editor) {
  toolbar
    .querySelectorAll<HTMLButtonElement>('[data-direction]')
    .forEach((control) => updateButton(control, e));
}

export function layerList(panel: HTMLElement, e: Editor, select: (layer: Layer) => void) {
  const list = document.createElement('div');
  list.className = 'layer-list';
  const hint = document.createElement('p');
  hint.textContent = 'Drag to reorder · Front at top';
  panel.append(hint, list);
  const layers = [...e.project.layers].reverse();
  function move(from: number, to: number) {
    if (!layers[to] || from === to) return;
    e.moveLayer(layers[from], layers.length - 1 - to);
    // The editor refresh replaces the list. Restore focus on the moved row.
    const grip = panel.querySelectorAll<HTMLButtonElement>('.layer-grip')[to];
    grip?.focus({ preventScroll: true });
    grip?.scrollIntoView({ block: 'nearest' });
    toast('Layer moved to position ' + (to + 1) + ' of ' + layers.length);
  }
  layers.forEach((layer, i) => {
    const row = document.createElement('div');
    row.className = 'layer-row';
    const poster = layer.kind === 'photo' ? e.images.get(layer.source) : undefined;
    const name =
      layer.kind === 'text'
        ? layer.value.trim() || 'Text'
        : layer.kind === 'sticker'
          ? (layer.motion ?? layer.design)
          : (poster?.clip ? 'Video ' : 'Photo ') + (layers.length - i);
    const item = button(
      name,
      layer.kind === 'text' ? 'Type' : layer.kind === 'sticker' ? 'Sticker' : undefined,
      () => select(layer),
      true,
    );
    if (poster) {
      const image = poster.cloneNode() as HTMLImageElement;
      image.draggable = false;
      image.alt = '';
      item.prepend(image);
    }
    const label = document.createElement('span');
    label.textContent = name;
    item.append(label);
    const grip = button('Reorder ' + name, 'GripVertical', () => {}, true);
    grip.className = 'layer-grip';
    grip.disabled = layers.length === 1;
    grip.title = 'Drag or use Up and Down to reorder';
    grip.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown');
    grip.onkeydown = (event) => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      event.stopPropagation();
      move(i, i + (event.key === 'ArrowUp' ? -1 : 1));
    };
    row.append(item, grip);
    list.append(row);
  });
  return bindLayerDrag(list, move);
}
