import { clamp } from '../core/model.ts';

// Keep the DOM order stable until drop. A quick touch swipe only scrolls.
export function bindSlideDrag(strip: HTMLElement, move: (from: number, to: number) => void) {
  let cancel = () => {};
  strip.oncontextmenu = (event) => event.preventDefault();
  strip.onpointerdown = (event) => {
    const card = (event.target as Element).closest('button');
    if (!card || !event.isPrimary || event.button !== 0) return;
    cancel();
    const id = event.pointerId;
    const cards = Array.from(strip.querySelectorAll('button'));
    const from = cards.indexOf(card);
    const start = strip.scrollLeft;
    const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth);
    const bounds = strip.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const minShift = cards[0].getBoundingClientRect().left - cardRect.left;
    const maxShift = cards[cards.length - 1].getBoundingClientRect().right - cardRect.right;
    const step = cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : 1;
    let x = event.clientX;
    let to = from;
    let mode: 'pending' | 'scroll' | 'drag' = 'pending';
    let frame = 0;
    function preview() {
      const delta = x - event.clientX + strip.scrollLeft - start;
      to = clamp(from + Math.round(delta / step), 0, cards.length - 1);
      cards.forEach((item, i) => {
        const shift = i > from && i <= to ? -step : i < from && i >= to ? step : 0;
        item.style.translate = (i === from ? clamp(delta, minShift, maxShift) : shift) + 'px';
      });
    }
    function autoScroll() {
      const speed = Math.max(0, x - bounds.right + 26) - Math.max(0, bounds.left + 26 - x);
      if (speed) {
        const next = clamp(strip.scrollLeft + clamp(speed / 3, -12, 12), 0, maxScroll);
        if (next !== strip.scrollLeft) {
          strip.scrollLeft = next;
          preview();
        }
      }
      frame = requestAnimationFrame(autoScroll);
    }
    function lift() {
      if (mode !== 'pending' || cards.length < 2) return;
      mode = 'drag';
      card!.classList.add('lifting');
      frame = requestAnimationFrame(autoScroll);
    }
    const timer = event.pointerType === 'touch' ? window.setTimeout(lift, 280) : undefined;
    card.setPointerCapture(id);
    card.onpointermove = (e) => {
      if (e.pointerId !== id) return;
      x = e.clientX;
      if (mode === 'pending' && Math.hypot(x - event.clientX, e.clientY - event.clientY) > 6) {
        if (event.pointerType === 'touch') mode = 'scroll';
        else lift();
      }
      if (mode === 'scroll') strip.scrollLeft = start + event.clientX - x;
      if (mode === 'drag') preview();
    };
    cancel = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      card.onpointermove =
        card.onpointerup =
        card.onlostpointercapture =
        card.onpointercancel =
          null;
      if (card.hasPointerCapture(id)) card.releasePointerCapture(id);
      card.classList.remove('lifting');
      for (const item of cards) item.style.translate = '';
      cancel = () => {};
    };
    card.onpointercancel = card.onlostpointercapture = (e) => {
      if (e.pointerId === id) cancel();
    };
    card.onpointerup = (e) => {
      if (e.pointerId !== id) return;
      if (mode !== 'pending') {
        const suppress = (click: MouseEvent) => click.stopImmediatePropagation();
        card.addEventListener('click', suppress, { capture: true, once: true });
        window.setTimeout(() => card.removeEventListener('click', suppress, true), 0);
      }
      cancel();
      if (
        mode === 'drag' &&
        from !== to &&
        e.clientY >= bounds.top - 32 &&
        e.clientY <= bounds.bottom + 32
      )
        move(from, to);
    };
  };
  return () => cancel();
}
