import { clamp } from '../core/model.ts';

export function bindLayerDrag(list: HTMLElement, move: (from: number, to: number) => void) {
  let cancel = () => {};
  list.onpointerdown = (event) => {
    const target = event.target as Element;
    const button = target.closest('button');
    const row = button?.closest<HTMLElement>('.layer-row');
    if (!button || !row || !event.isPrimary || event.button !== 0 || list.children.length < 2)
      return;
    if (event.pointerType === 'touch' && !target.closest('.layer-grip')) return;
    const rows = Array.from(list.children) as HTMLElement[];
    const from = rows.indexOf(row);
    const scroller = list.closest<HTMLElement>('#panel')!;
    const sidebar = list.closest<HTMLElement>('aside')!;
    const scroll = scroller.scrollHeight > scroller.clientHeight ? scroller : sidebar;
    const bounds = scroll.getBoundingClientRect();
    const start = scroll.scrollTop;
    const step = rows[1].offsetTop - rows[0].offsetTop;
    const id = event.pointerId;
    let y = event.clientY;
    let to = from;
    let frame = 0;
    let dragging = false;
    function preview() {
      const delta = y - event.clientY + scroll.scrollTop - start;
      to = clamp(from + Math.round(delta / step), 0, rows.length - 1);
      rows.forEach((item, i) => {
        const offset = i > from && i <= to ? -step : i < from && i >= to ? step : 0;
        item.style.translate = '0 ' + (i === from ? delta : offset) + 'px';
      });
    }
    function tick() {
      const speed = Math.max(0, y - bounds.bottom + 28) - Math.max(0, bounds.top + 28 - y);
      if (speed) {
        scroll.scrollTop += clamp(speed / 3, -10, 10);
        preview();
      }
      frame = requestAnimationFrame(tick);
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      cancel();
    };
    const abort = () => cancel();
    cancel = () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', escape, true);
      window.removeEventListener('blur', abort);
      button.onpointermove =
        button.onpointerup =
        button.onpointercancel =
        button.onlostpointercapture =
          null;
      if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
      row.classList.remove('dragging');
      for (const item of rows) item.style.translate = '';
      cancel = () => {};
    };
    button.setPointerCapture(id);
    document.addEventListener('keydown', escape, true);
    window.addEventListener('blur', abort);
    button.onpointermove = (e) => {
      if (e.pointerId !== id) return;
      y = e.clientY;
      if (!dragging) {
        if (Math.abs(y - event.clientY) < 5) return;
        dragging = true;
        row.classList.add('dragging');
        frame = requestAnimationFrame(tick);
      }
      preview();
    };
    button.onpointercancel = button.onlostpointercapture = abort;
    button.onpointerup = (e) => {
      if (e.pointerId !== id) return;
      const drop = dragging && e.clientX >= bounds.left - 20 && e.clientX <= bounds.right + 20;
      cancel();
      if (dragging) {
        const block = (click: MouseEvent) => click.stopImmediatePropagation();
        button.addEventListener('click', block, { once: true, capture: true });
        window.setTimeout(() => button.removeEventListener('click', block, true), 0);
      }
      if (drop) move(from, to);
    };
  };
  return () => cancel();
}
