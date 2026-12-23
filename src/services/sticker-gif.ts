import { GIFEncoder } from 'gifenc';
import { period, type Motion } from '../core/motion.ts';
import { drawLoop } from '../editor/motion.ts';
import { canvas } from './images.ts';

// Single-colour stickers need only two palette entries, including transparency.
export function stickerGif(motion: Motion, color: string, size = 320) {
  const gif = GIFEncoder();
  const surface = canvas(size, size);
  const ctx = surface.getContext('2d', { willReadFrequently: true })!;
  const palette = [[0, 0, 0], [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))];
  const pixels = new Uint8Array(size * size);
  ctx.translate(size / 2, size / 2);
  ctx.fillStyle = color;
  for (let frame = 0; frame < 25; frame++) {
    ctx.clearRect(-size / 2, -size / 2, size, size);
    drawLoop(ctx, motion, size, size, (frame * period) / 25);
    const { data } = ctx.getImageData(0, 0, size, size);
    for (let i = 0; i < pixels.length; i++) pixels[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
    gif.writeFrame(pixels, size, size, {
      palette,
      transparent: true,
      dispose: 2,
      delay: (period * 1000) / 25,
      repeat: 0,
    });
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}
