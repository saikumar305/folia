import { loops, period, type Motion } from '../core/motion.ts';
import { fitArt } from './art.ts';

// Each motif stays inside a unit square centred at the origin.
export function drawLoop(
  ctx: CanvasRenderingContext2D,
  motion: Motion,
  w: number,
  h: number,
  time: number,
) {
  const tau = Math.PI * 2;
  const phase = time / period;
  const a = phase * tau;
  ctx.save();
  ctx.scale(w, h);
  function stamp(x: number, y: number, size: number, turn = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    fitArt(ctx, loops[motion].design, size, size);
    ctx.restore();
  }
  switch (motion) {
    case 'Twinkle':
      stamp(-0.12, 0.05, 0.51 + 0.19 * Math.cos(a), 0.14 * Math.sin(a));
      stamp(0.23, -0.24, 0.31 - 0.14 * Math.cos(a), -0.16 * Math.sin(a));
      stamp(0.27, 0.27, 0.23 + 0.11 * Math.sin(a));
      break;
    case 'Shimmer':
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        stamp(
          (t - 0.5) * 0.72,
          0.13 * Math.cos(t * Math.PI * 2),
          0.19 + 0.09 * Math.cos(a - i * 1.2),
          0.25 * Math.sin(a + i),
        );
      }
      break;
    case 'Hearts':
    case 'Drift':
      for (let i = 0; i < 4; i++) {
        const t = (phase + i / 4) % 1;
        const side = [-0.26, 0.12, -0.09, 0.26][i];
        stamp(
          side + 0.045 * Math.sin(t * tau),
          (0.5 - t) * 0.93,
          (i % 2 ? 0.25 : 0.34) * Math.sin(t * Math.PI),
          motion === 'Hearts' ? 0.22 * Math.sin(t * tau) : t * Math.PI,
        );
      }
      break;
    case 'Orbit':
      stamp(0, 0, 0.34 + 0.06 * Math.sin(a));
      for (let i = 0; i < 6; i++) {
        const t = a + (tau * i) / 6;
        stamp(0.38 * Math.cos(t), 0.38 * Math.sin(t), 0.14 + 0.055 * Math.sin(t));
      }
      break;
    case 'Bloom':
      stamp(0, 0, 0.8 + 0.14 * Math.cos(a), a / 4);
      break;
  }
  ctx.restore();
}
