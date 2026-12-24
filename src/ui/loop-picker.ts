import { loops, type Motion } from '../core/motion.ts';
import { height, type Sticker } from '../core/model.ts';
import type { Editor } from '../editor/editor.ts';
import { drawLoop } from '../editor/motion.ts';
import { canvas } from '../services/images.ts';
import { button } from './dom.ts';

export function loopPicker(group: HTMLElement, e: Editor, add: (layer: Sticker) => void) {
  const tiles = (Object.keys(loops) as Motion[]).map((motion) => {
    const { design, color } = loops[motion];
    const item = button(motion, undefined, () =>
      add({
        kind: 'sticker',
        design,
        motion,
        color,
        x: e.center,
        y: height(e.project) / 2,
        w: 330,
        h: 330,
        angle: 0,
      }),
    );
    const surface = canvas(100, 100);
    const ctx = surface.getContext('2d')!;
    ctx.translate(50, 50);
    ctx.fillStyle = color;
    item.prepend(surface);
    group.append(item);
    return { motion, ctx };
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function tick() {
    if (!group.isConnected) return;
    const time = reduced.matches ? 0 : performance.now() / 1000;
    if (!group.closest('[hidden]'))
      for (const { motion, ctx } of tiles) {
        ctx.clearRect(-50, -50, 100, 100);
        drawLoop(ctx, motion, 100, 100, time);
      }
    if (!reduced.matches) window.setTimeout(tick, 80);
  }
  tick();
}
