import { get } from '../ui/dom.ts';
import { WIDTH, height, clamp } from '../core/model.ts';
import { contains } from '../core/geometry.ts';
import { render } from './render.ts';
import type { Editor } from './editor.ts';

export function stage(editor: Editor) {
  const view = get('viewport'),
    board = get('board'),
    box = get('selection');
  const canvas = get<HTMLCanvasElement>('canvas');
  const updateCenter = () => {
    const rect = board.getBoundingClientRect();
    editor.center = clamp(
      (view.getBoundingClientRect().left + view.clientWidth / 2 - rect.left) / editor.scale,
      0,
      editor.project.count * WIDTH,
    );
  };
  view.onscroll = updateCenter;
  function paint() {
    const p = editor.project;
    render(canvas, p, editor.images);
    const l = editor.selected;
    box.hidden = !l || editor.pan;
    if (l) {
      const s = editor.scale;
      Object.assign(box.style, {
        left: l.x * s + 'px',
        top: l.y * s + 'px',
        width: l.w * s + 'px',
        height: l.h * s + 'px',
        transform: 'translate(-50%,-50%) rotate(' + l.angle + 'deg)',
      });
    }
    for (const axis of ['x', 'y'] as const) {
      const line = get('guide-' + axis);
      const position = editor.guides[axis];
      line.hidden = position === undefined;
      if (position !== undefined)
        line.style[axis === 'x' ? 'left' : 'top'] = position * editor.scale + 'px';
    }
  }
  function resize() {
    const p = editor.project;
    const w = WIDTH * p.count,
      h = height(p);
    const mobile = matchMedia('(max-width: 760px)').matches;
    const width = view.clientWidth - (mobile ? 32 : 88);
    const fit = Math.min(
      width / (mobile ? Math.min(w, WIDTH * 1.19) : Math.min(w, WIDTH * 4)),
      (view.clientHeight - 100) / h,
    );
    const scale = Math.max(0.045, fit * editor.zoom);
    const ratio = Math.min(2, 8192 / (w * scale), 3584 / (h * scale));
    const previous = editor.scale;
    editor.scale = scale;
    board.style.width = w * scale + 'px';
    board.style.height = h * scale + 'px';
    const pixels = Math.round(w * scale * ratio);
    if (canvas.width !== pixels || canvas.height !== Math.round(h * scale * ratio)) {
      canvas.width = pixels;
      canvas.height = Math.round(h * scale * ratio);
    }
    get('markers').replaceChildren(
      ...Array.from({ length: p.count }, (_, i) => {
        const marker = document.createElement('span');
        marker.textContent = scale * WIDTH > 75 ? 'Slide ' + (i + 1) : String(i + 1);
        return marker;
      }),
    );
    if (previous !== scale) {
      view.scrollLeft = editor.zoom === 1 ? 0 : editor.center * scale - view.clientWidth / 2;
      view.scrollTop = (view.scrollHeight - view.clientHeight) / 2;
    }
    get('percent').textContent = Math.round(scale * 100) + '%';
    board.classList.toggle('pan', editor.pan);
    updateCenter();
    paint();
  }
  new ResizeObserver(resize).observe(view);
  editor.paint = paint;
  board.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const rect = board.getBoundingClientRect();
    const start = {
      x: (e.clientX - rect.left) / editor.scale,
      y: (e.clientY - rect.top) / editor.scale,
    };
    const handle = e.target === get('resize');
    const layer = handle
      ? editor.selected
      : [...editor.project.layers].reverse().find((l) => contains(l, start));
    // On touch screens a swipe scrolls until the user explicitly selects a layer.
    const touchPan = e.pointerType === 'touch' && !handle && editor.selected !== layer;
    const pan = editor.pan || !layer || touchPan;
    let moved = false;
    if (!editor.pan && !touchPan) editor.selected = layer;
    const scroll = { x: view.scrollLeft, y: view.scrollTop };
    const original = layer && { ...layer };
    board.setPointerCapture(e.pointerId);
    editor.begin();
    paint();
    board.onpointermove = (event) => {
      if (event.pointerId !== e.pointerId) return;
      const dx = event.clientX - e.clientX,
        dy = event.clientY - e.clientY;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;
      if (pan) {
        view.scrollTo(scroll.x - dx, scroll.y - dy);
        return;
      }
      if (!layer || !original) return;
      if (handle) {
        const x = start.x - original.x,
          y = start.y - original.y;
        const factor = clamp(
          Math.hypot(x + dx / editor.scale, y + dy / editor.scale) / Math.max(1, Math.hypot(x, y)),
          48 / Math.max(original.w, original.h),
          (5 * WIDTH) / Math.max(original.w, original.h),
        );
        layer.w = original.w * factor;
        layer.h = original.h * factor;
      } else
        editor.move(
          layer,
          original.x + dx / editor.scale,
          original.y + dy / editor.scale,
          editor.snap && !event.altKey,
        );
      paint();
    };
    board.onlostpointercapture = () => {
      if (touchPan && !editor.pan) editor.selected = moved ? undefined : layer;
      board.onpointermove = null;
      board.onlostpointercapture = null;
      editor.commit();
    };
  };
  view.onpointerdown = (e) => {
    if (e.target === view || e.target === get('space')) {
      editor.selected = undefined;
      editor.refresh();
    }
  };
  return resize;
}
