import type { StickerId } from './art.ts';

export const loops = {
  Twinkle: { design: 'Sparkle', color: '#f7ad21' },
  Shimmer: { design: 'Star', color: '#bb86ff' },
  Hearts: { design: 'Heart', color: '#ff4872' },
  Orbit: { design: 'Oval', color: '#23b6ae' },
  Bloom: { design: 'Flower', color: '#ee62ab' },
  Drift: { design: 'Diamond', color: '#6394ff' },
} as const satisfies Record<string, { design: StickerId; color: string }>;
export type Motion = keyof typeof loops;
export function isMotion(value: unknown): value is Motion {
  return typeof value === 'string' && Object.hasOwn(loops, value);
}
export const period = 2.5;
