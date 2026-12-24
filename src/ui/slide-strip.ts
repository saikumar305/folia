import { moveSlide, slideAt } from '../core/slide-order.ts';
import type { Editor } from '../editor/editor.ts';
import { get } from './dom.ts';
import { bindSlideDrag } from './slide-drag.ts';

export function slideStrip(
  editor: Editor,
  navigate: (index: number) => void,
  closePanel: () => void,
) {
  const toggle = get('timeline-toggle'),
    timeline = get('timeline'),
    strip = get('slide-strip');
  const left = get<HTMLButtonElement>('move-left'),
    right = get<HTMLButtonElement>('move-right');
  const canvas = get<HTMLCanvasElement>('canvas');
  const compact = matchMedia('(max-width:760px), (max-height:540px)');
  const tip = get('slide-tip');
  let active = 0;
  const previous = get<HTMLButtonElement>('previous-slide');
  const nextSlide = get<HTMLButtonElement>('next-slide');
  const position = get('position');
  function updatePosition() {
    const index = slideAt(editor.project, editor.center);
    const label = index + 1 + ' / ' + editor.project.count;
    if (position.textContent !== label) position.textContent = label;
    previous.disabled = index === 0;
    nextSlide.disabled = index === editor.project.count - 1;
    return index;
  }
  function highlight() {
    const index = updatePosition();
    left.disabled = index === 0;
    right.disabled = index === editor.project.count - 1;
    strip.children[active]?.removeAttribute('aria-current');
    active = index;
    const card = strip.children[index];
    card?.setAttribute('aria-current', 'true');
    card?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }
  function select(index: number) {
    editor.selected = undefined;
    navigate(index);
    editor.refresh();
  }
  function move(from: number, to: number) {
    editor.change(() => {
      moveSlide(editor.project, from, to);
      editor.selected = undefined;
      navigate(to);
    });
    tip.textContent = 'Moved slide ' + (from + 1) + ' to ' + (to + 1) + ' · Undo available';
    (strip.children[to] as HTMLButtonElement).focus({ preventScroll: true });
  }
  previous.onclick = () => select(updatePosition() - 1);
  nextSlide.onclick = () => select(updatePosition() + 1);
  left.onclick = () => move(active, active - 1);
  right.onclick = () => move(active, active + 1);
  const cancel = bindSlideDrag(strip, move);
  function close() {
    if (timeline.hidden) return false;
    cancel();
    timeline.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    return true;
  }
  toggle.onclick = () => {
    if (close()) return;
    if (compact.matches) closePanel();
    toggle.setAttribute('aria-expanded', 'true');
    timeline.hidden = false;
    editor.refresh();
  };
  get('viewport').addEventListener('scroll', () => {
    if (!timeline.hidden) highlight();
    else updatePosition();
  });
  strip.onkeydown = (e) => {
    if (e.key === 'Delete' || e.key === 'Backspace') e.stopPropagation();
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();
    const index = Array.from(strip.children).indexOf(e.target as Element);
    const next = index + (e.key === 'ArrowLeft' ? -1 : 1);
    if (!strip.children[next]) return;
    if (e.altKey) move(index, next);
    else {
      select(next);
      (strip.children[next] as HTMLElement).focus();
    }
  };
  function refresh() {
    if (timeline.hidden) {
      updatePosition();
      return;
    }
    if (compact.matches && document.body.classList.contains('open')) {
      close();
      return;
    }
    cancel();
    tip.textContent = matchMedia('(pointer:coarse)').matches
      ? 'Hold and drag to reorder'
      : 'Drag to reorder';
    const count = editor.project.count;
    const width = canvas.width / count;
    if (strip.childElementCount !== count) {
      strip.replaceChildren(
        ...Array.from({ length: count }, (_, index) => {
          const card = document.createElement('button');
          card.setAttribute('aria-label', 'Go to slide ' + (index + 1));
          card.title = 'Slide ' + (index + 1) + ' · Alt + arrow keys to move';
          const number = document.createElement('span');
          number.textContent = String(index + 1);
          card.append(document.createElement('canvas'), number);
          card.onclick = () => select(index);
          return card;
        }),
      );
    }
    strip.querySelectorAll('canvas').forEach((thumb, i) => {
      thumb.height = 128;
      thumb.width = Math.round((128 * width) / canvas.height);
      thumb
        .getContext('2d')!
        .drawImage(canvas, i * width, 0, width, canvas.height, 0, 0, thumb.width, thumb.height);
    });
    highlight();
  }
  return { refresh, close };
}
