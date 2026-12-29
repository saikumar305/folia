import { get, iconNode } from '../ui/dom.ts';
import { WIDTH, height, clamp, isEmptySlot, type Photo } from '../core/model.ts';
import { isSlideEmpty } from '../core/layouts.ts';
import { bindGestures } from './gestures.ts';
import { extent } from '../core/geometry.ts';
import { render } from './render.ts';
import type { Editor } from './editor.ts';

type SlotEntry = {
  el: HTMLDivElement;
  btn: HTMLButtonElement;
  target: Photo | { slide: number };
  locked: boolean;
};

export function stage(editor: Editor) {
  const view = get('viewport'),
    board = get('board'),
    box = get('selection'),
    emptyOverlay = get('empty-slots');
  const canvas = get<HTMLCanvasElement>('canvas');
  const slotNodes = new Map<string, SlotEntry>();
  function syncEmptySlots() {
    const p = editor.project;
    const s = editor.scale;
    const h = height(p);
    const active = new Set<string>();
    const desired: {
      key: string;
      scene: boolean;
      locked: boolean;
      x: number;
      y: number;
      w: number;
      h: number;
      angle: number;
      label: string;
      target: Photo | { slide: number };
    }[] = [];

    let emptyCount = 0;
    for (let i = 0; i < p.layers.length; i++) {
      const layer = p.layers[i];
      if (!isEmptySlot(layer) || layer.hidden) continue;
      emptyCount++;
      const locked = Boolean(layer.locked);
      desired.push({
        key: 'layer:' + (layer.id ?? i),
        scene: false,
        locked,
        x: layer.x,
        y: layer.y,
        w: layer.w,
        h: layer.h,
        angle: layer.angle,
        label: (locked ? 'Locked empty slot ' : 'Add photo or video to slot ') + emptyCount,
        target: layer,
      });
    }
    for (let i = 0; i < p.count; i++) {
      if (!isSlideEmpty(p, i)) continue;
      desired.push({
        key: 'slide:' + i,
        scene: true,
        locked: false,
        x: (i + 0.5) * WIDTH,
        y: h / 2,
        w: WIDTH,
        h,
        angle: 0,
        label: 'Add photo or video to slide ' + (i + 1),
        target: { slide: i },
      });
    }

    for (const item of desired) {
      active.add(item.key);
      let entry = slotNodes.get(item.key);
      if (!entry) {
        const el = document.createElement('div');
        el.className = 'slot-placeholder';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'slot-add';
        btn.append(iconNode('Plus', 2.2));
        const created: SlotEntry = { el, btn, target: item.target, locked: item.locked };
        btn.onpointerdown = (ev) => {
          if (!created.locked) ev.stopPropagation();
        };
        btn.onclick = () => {
          if (editor.pan || created.locked) return;
          editor.pickMedia(created.target);
        };
        const dropTarget = item.scene ? btn : el;
        dropTarget.ondragover = (ev) => {
          if (created.locked || !ev.dataTransfer?.types.includes('Files')) return;
          ev.preventDefault();
          ev.stopPropagation();
          el.classList.add('is-drop');
        };
        dropTarget.ondragleave = () => el.classList.remove('is-drop');
        dropTarget.ondrop = (ev) => {
          if (created.locked) return;
          const files = Array.from(ev.dataTransfer?.files ?? []);
          if (!files.length) return;
          ev.preventDefault();
          ev.stopPropagation();
          el.classList.remove('is-drop');
          editor.uploadMedia(files, created.target);
        };
        el.append(btn);
        entry = created;
        slotNodes.set(item.key, entry);
      }
      entry.target = item.target;
      entry.locked = item.locked;
      entry.btn.disabled = item.locked;
      entry.el.classList.toggle('is-scene', item.scene);
      entry.el.classList.toggle('is-locked', item.locked);
      entry.el.classList.toggle('is-selected', !item.scene && editor.selected === item.target);
      if (item.locked) entry.el.classList.remove('is-drop');
      const pxW = item.w * s;
      const pxH = item.h * s;
      Object.assign(entry.el.style, {
        left: item.x * s + 'px',
        top: item.y * s + 'px',
        width: pxW + 'px',
        height: pxH + 'px',
        transform: 'translate(-50%,-50%) rotate(' + item.angle + 'deg)',
      });
      const badge = Math.round(clamp(Math.min(pxW, pxH) * (item.scene ? 0.22 : 0.34), 30, 56));
      entry.btn.style.width = badge + 'px';
      entry.btn.style.height = badge + 'px';
      entry.btn.setAttribute('aria-label', item.label);
      entry.btn.title = item.label;
      if (entry.el.parentElement !== emptyOverlay) emptyOverlay.append(entry.el);
    }
    for (const [key, entry] of slotNodes) {
      if (!active.has(key)) {
        entry.el.remove();
        slotNodes.delete(key);
      }
    }
  }
  let focused: number | undefined;
  let scrollPosition = 0;
  function goToSlide(index: number) {
    focused = index;
    editor.center = (index + 0.5) * WIDTH;
    const offset = board.getBoundingClientRect().left - view.getBoundingClientRect().left;
    view.scrollLeft += offset + editor.center * editor.scale - view.clientWidth / 2;
    scrollPosition = view.scrollLeft;
  }
  const updateCenter = () => {
    if (
      focused !== undefined &&
      focused < editor.project.count &&
      view.scrollLeft === scrollPosition
    )
      return;
    focused = undefined;
    const rect = board.getBoundingClientRect();
    editor.center = clamp(
      (view.getBoundingClientRect().left + view.clientWidth / 2 - rect.left) / editor.scale,
      0,
      editor.project.count * WIDTH,
    );
  };
  view.onscroll = updateCenter;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let last = 0;
  function animate(now: number) {
    frame = 0;
    if (reduced.matches) return;
    const p = editor.project;
    const moving = p.layers.filter((l) => l.kind === 'sticker' && l.motion && !l.hidden);
    if (!moving.length) return;
    frame = requestAnimationFrame(animate);
    if (now - last < 65 || get<HTMLDialogElement>('modal').open) return;
    last = now;
    // Clip repaints to the moving layers while preserving the stacking order.
    const ctx = canvas.getContext('2d')!;
    ctx.save();
    ctx.setTransform(canvas.width / (p.count * WIDTH), 0, 0, canvas.height / height(p), 0, 0);
    ctx.beginPath();
    for (const layer of moving) {
      const r = extent(layer);
      ctx.rect(layer.x - r.x - 4, layer.y - r.y - 4, 2 * r.x + 8, 2 * r.y + 8);
    }
    ctx.clip();
    render(canvas, p, editor.images, undefined, undefined, now / 1000);
    ctx.restore();
  }
  reduced.onchange = () => paint();
  function paint() {
    const p = editor.project;
    render(
      canvas,
      p,
      editor.images,
      undefined,
      undefined,
      reduced.matches ? 0 : performance.now() / 1000,
    );
    syncEmptySlots();
    const moving = p.layers.some((l) => l.kind === 'sticker' && l.motion && !l.hidden);
    if (!frame && !reduced.matches && moving) frame = requestAnimationFrame(animate);
    const l = editor.selected;
    box.hidden = !l || editor.pan || Boolean(l.hidden);
    box.classList.toggle('crop', !!l && editor.cropping === l);
    box.classList.toggle('photo', l?.kind === 'photo');
    if (l) {
      box.classList.toggle('locked', Boolean(l.locked));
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
  let lastWidth = 0;
  let lastHeight = 0;
  let lastFocus: typeof editor.selected;
  let laidOut = false;
  function resize() {
    const p = editor.project;
    const w = WIDTH * p.count,
      h = height(p);
    const mobile = matchMedia('(max-width: 760px)').matches;
    const width = view.clientWidth - (mobile ? 32 : 88);
    const compact = mobile || matchMedia('(max-height: 540px)').matches;
    const docked = compact && document.body.classList.contains('open');
    const focus =
      docked && document.body.classList.contains('editing') ? editor.selected : undefined;
    // Read the actual workspace padding, including short landscape layouts.
    const space = getComputedStyle(get('space'));
    const padding = parseFloat(space.paddingTop) + parseFloat(space.paddingBottom);
    const available = Math.max(24, view.clientHeight - padding);
    const fit = Math.min(width / Math.min(w, WIDTH * (compact ? 1.19 : 4)), available / h);
    // A temporary fit keeps the whole selected frame in view. Preserve manual zoom
    // for when the drawer closes, even if the selected layer spans two slides.
    const bounds = focus && extent(focus);
    const scale = Math.max(
      0.01,
      docked
        ? Math.min(
            fit,
            bounds ? width / (2 * bounds.x) : fit,
            bounds ? available / (2 * bounds.y) : fit,
          )
        : fit * editor.zoom,
    );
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
    const resized =
      previous !== scale || lastWidth !== view.clientWidth || lastHeight !== view.clientHeight;
    const clipped =
      focus &&
      bounds &&
      (Math.abs(focus.x - editor.center) + bounds.x) * scale > view.clientWidth / 2;
    if (resized || focus !== lastFocus || clipped) {
      const anchor = focus?.x ?? editor.center;
      view.scrollLeft = laidOut ? (mobile ? 16 : 44) + anchor * scale - view.clientWidth / 2 : 0;
      view.scrollTop = (view.scrollHeight - view.clientHeight) / 2;
    }
    laidOut = true;
    lastFocus = focus;
    lastWidth = view.clientWidth;
    lastHeight = view.clientHeight;
    get('percent').textContent = Math.round(scale * 100) + '%';
    board.classList.toggle('pan', editor.pan);
    if (focus) focused = undefined;
    if (resized && focused !== undefined && focused < p.count) goToSlide(focused);
    updateCenter();
    paint();
  }
  new ResizeObserver(resize).observe(view);
  editor.paint = paint;
  bindGestures(editor, board, view);
  view.onpointerdown = (e) => {
    if (e.isPrimary && (e.target === view || e.target === get('space'))) {
      editor.selected = undefined;
      editor.refresh();
    }
  };
  return { resize, goToSlide };
}
