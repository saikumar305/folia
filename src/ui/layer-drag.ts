import { reorderLayers } from '../core/layer-order.ts';
import { clamp, type Layer } from '../core/model.ts';
import type { Editor } from '../editor/editor.ts';
import { button, toast } from './dom.ts';

export function layerGrip(panel: HTMLElement, editor: Editor, layer: Layer, label: string) {
  const grip = button('Reorder ' + label, 'GripVertical', () => {}, true);
  grip.className = 'layer-grip';
  grip.disabled = Boolean(layer.locked);
  grip.setAttribute(
    'aria-description',
    'Drag or use the up and down arrows. Top layers appear in front.',
  );
  const layers = editor.project.layers;
  const from = layers.length - 1 - layers.indexOf(layer);
  function move(to: number) {
    if (
      to === from ||
      to < 0 ||
      to >= layers.length ||
      layers !== editor.project.layers ||
      !grip.isConnected
    )
      return;
    let moved = false;
    editor.change(() => {
      moved = reorderLayers(layers, layer, to);
    });
    if (!moved) return;
    const next = panel.querySelectorAll<HTMLButtonElement>('.layer-grip')[to];
    next?.focus({ preventScroll: true });
    next?.scrollIntoView({ block: 'nearest' });
    toast('Layer moved to position ' + (to + 1) + ' of ' + layers.length);
  }
  grip.onkeydown = (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    e.stopPropagation();
    move(from + (e.key === 'ArrowUp' ? -1 : 1));
  };
  grip.onclick = (e) => {
    if (e.detail === 0) toast('Use ↑ or ↓ to move this layer.');
  };
  grip.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || layer.locked) return;
    const rows = Array.from(panel.querySelectorAll<HTMLElement>('.layer-row'));
    const source = rows[from];
    if (from < 0 || !source) return;
    const bounds = panel.getBoundingClientRect();
    const scroll = panel.scrollTop;
    const maxScroll = Math.max(0, panel.scrollHeight - panel.clientHeight);
    const sourceRect = source.getBoundingClientRect();
    const minShift = rows[0].getBoundingClientRect().top - sourceRect.top;
    const maxShift = rows[rows.length - 1].getBoundingClientRect().bottom - sourceRect.bottom;
    const centers = rows.map((row) => {
      const rect = row.getBoundingClientRect();
      return rect.top + rect.height / 2;
    });
    let y = e.clientY,
      to = from,
      frame = 0,
      dragging = false;
    grip.setPointerCapture(e.pointerId);
    function paint() {
      if (!grip.isConnected) return;
      const offset = panel.scrollTop - scroll;
      source.style.translate = '0 ' + clamp(y - e.clientY + offset, minShift, maxShift) + 'px';
      rows[to]?.classList.remove('drop-above', 'drop-below');
      to = centers.filter((center, i) => i !== from && center < y + offset).length;
      if (to !== from) rows[to]?.classList.add(to < from ? 'drop-above' : 'drop-below');
    }
    function tick() {
      if (!grip.isConnected) return;
      const delta = y < bounds.top + 32 ? -7 : y > bounds.bottom - 32 ? 7 : 0;
      if (delta) {
        const next = clamp(panel.scrollTop + delta, 0, maxScroll);
        if (next !== panel.scrollTop) {
          panel.scrollTop = next;
          paint();
        }
      }
      frame = requestAnimationFrame(tick);
    }
    grip.onpointermove = (event) => {
      if (event.pointerId !== e.pointerId) return;
      y = event.clientY;
      if (!dragging) {
        if (Math.abs(y - e.clientY) < 4) return;
        dragging = true;
        source.classList.add('dragging');
        frame = requestAnimationFrame(tick);
      }
      paint();
    };
    function finish(event: PointerEvent) {
      if (event.pointerId !== e.pointerId) return;
      cancelAnimationFrame(frame);
      grip.onpointermove =
        grip.onpointerup =
        grip.onpointercancel =
        grip.onlostpointercapture =
          null;
      source.style.translate = '';
      source.classList.remove('dragging');
      rows[to]?.classList.remove('drop-above', 'drop-below');
      if (dragging && event.type === 'pointerup') move(to);
    }
    grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = finish;
  };
  return grip;
}
