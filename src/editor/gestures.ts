import { gesture, scaleFrame, transformCrop, transformFrame } from '../core/gestures.ts';
import { rotate } from '../core/geometry.ts';
import type { Point } from '../core/model.ts';
import { hitLayer } from './art.ts';
import type { Editor } from './editor.ts';

export function bindGestures(editor: Editor, board: HTMLElement, view: HTMLElement) {
  const pointers = new Map<number, Point>();
  const point = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });
  function pose() {
    const rect = board.getBoundingClientRect();
    return gesture(
      Array.from(pointers.values(), (p) => ({
        x: (p.x - rect.left) / editor.scale,
        y: (p.y - rect.top) / editor.scale,
      })),
    );
  }
  board.onpointerdown = (first) => {
    if (first.button !== 0 || !first.isPrimary || pointers.size) return;
    pointers.set(first.pointerId, point(first));
    let start = pose();
    let handle = first.target instanceof HTMLElement ? first.target.dataset.resize : undefined;
    if (editor.selected?.locked) handle = undefined;
    const layer = handle
      ? editor.selected
      : editor.cropping &&
          !editor.cropping.locked &&
          !editor.cropping.hidden &&
          hitLayer(editor.cropping, start)
        ? editor.cropping
        : [...editor.project.layers]
            .reverse()
            .find((l) => !l.hidden && !l.locked && hitLayer(l, start));
    let navigate = first.pointerType === 'touch' && !handle && editor.selected !== layer;
    let moved = false;
    let original = layer && { ...layer };
    const scroll = { x: view.scrollLeft, y: view.scrollTop };
    if (!editor.pan && !navigate) editor.selected = layer;
    board.setPointerCapture(first.pointerId);
    editor.begin();
    editor.paint();

    function add(e: PointerEvent) {
      if (
        pointers.has(e.pointerId) ||
        first.pointerType !== 'touch' ||
        e.pointerType !== 'touch' ||
        pointers.size !== 1 ||
        !layer ||
        editor.pan
      )
        return;
      pointers.set(e.pointerId, point(e));
      board.setPointerCapture(e.pointerId);
      navigate = false;
      moved = true;
      handle = undefined;
      editor.selected = layer;
      editor.guides = {};
      original = { ...layer };
      start = pose();
      editor.paint();
    }
    function move(e: PointerEvent) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, point(e));
      const dx = e.clientX - first.clientX,
        dy = e.clientY - first.clientY;
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;
      if (editor.pan || navigate || !layer || !original) {
        view.scrollTo(scroll.x - dx, scroll.y - dy);
        return;
      }
      const now = pose();
      const delta = { x: now.x - start.x, y: now.y - start.y };
      if (editor.cropping === layer && original.kind === 'photo') {
        const image = editor.images.get(original.source);
        if (image) Object.assign(layer, transformCrop(original, start, now, image));
      } else if (pointers.size === 2) {
        const frame = transformFrame(original, start, now);
        Object.assign(layer, frame);
        editor.move(layer, frame.x, frame.y, false);
      } else if (handle === 'width' || handle === 'height') {
        const local = rotate(delta, -original.angle);
        if (handle === 'width') layer.w = Math.max(30, original.w + 2 * local.x);
        else layer.h = Math.max(20, original.h + 2 * local.y);
      } else if (handle) {
        const { x, y } = original;
        const distance = (p: Point) => Math.hypot(p.x - x, p.y - y);
        Object.assign(layer, scaleFrame(original, distance(now) / Math.max(1, distance(start))));
      } else
        editor.move(layer, original.x + delta.x, original.y + delta.y, editor.snap && !e.altKey);
      editor.paint();
    }
    function end(e: PointerEvent) {
      if (!pointers.delete(e.pointerId)) return;
      if (pointers.size) {
        start = pose();
        original = layer && { ...layer };
        return;
      }
      if (navigate && !editor.pan) editor.selected = moved ? undefined : layer;
      view.removeEventListener('pointerdown', add);
      board.onpointermove =
        board.onpointerup =
        board.onpointercancel =
        board.onlostpointercapture =
          null;
      editor.commit();
    }
    view.addEventListener('pointerdown', add);
    board.onpointermove = move;
    board.onpointerup = board.onpointercancel = board.onlostpointercapture = end;
  };
}
