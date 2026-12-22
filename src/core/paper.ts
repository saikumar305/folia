import { clamp } from './model.ts';
export const edges = ['Off', 'All', 'Top', 'Bottom', 'Left', 'Right'] as const;
export type PaperEdge = (typeof edges)[number];
export type Tear = { edge: Exclude<PaperEdge, 'Off'>; depth: number };
export const defaultDepth = 55;

// Multiple scales of noise give a wandering tear and fine exposed fibres.
// All distances are in layer space so adjacent slides share the exact same edge.
function noise(seed: number, pos: number) {
  const index = Math.floor(pos);
  function sample(i: number) {
    let n = Math.imul(seed ^ i, 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  }
  return sample(index) * (1 - pos + index) + sample(index + 1) * (pos - index);
}
export type Tracer = Pick<CanvasPath, 'moveTo' | 'lineTo' | 'closePath'>;
export function tracePaper(
  path: Tracer,
  w: number,
  h: number,
  tear: Tear,
  source: string,
  border: number,
  band: 0 | 1 | 2,
) {
  const inset = band === 2 ? border : 0;
  const depth = Math.min(
    (Math.min(w, h) - 2 * border) * 0.16,
    8 + 0.86 * clamp(tear.depth, 1, 100),
  );
  let hash = 17;
  for (const ch of source) hash = Math.imul(hash, 31) + ch.charCodeAt(0);
  const x = w / 2 - inset,
    y = h / 2 - inset;
  const mix = [0, 0.46, 1][band];
  const base = depth * (0.48 + 0.24 * mix);
  const margin = (side: PaperEdge) => (tear.edge === 'All' || tear.edge === side ? base : 0);
  const left = -x + margin('Left'),
    right = x - margin('Right'),
    top = -y + margin('Top'),
    bottom = y - margin('Bottom');
  path.moveTo(left, top);
  function edge(name: PaperEdge, seed: number, ax: number, ay: number, bx: number, by: number) {
    if (tear.edge === 'All' || tear.edge === name) {
      const dx = bx - ax,
        dy = by - ay,
        len = Math.hypot(dx, dy);
      const key = hash ^ seed;
      const steps = Math.min(2400, Math.max(12, Math.ceil(len / 1.45)));
      for (let i = 1; i < steps; i++) {
        const t = i / steps,
          along = t * len;
        // Sample the same contour on all bands, including at adjoining corners.
        const d =
          along + (dx > 0 ? ax + w / 2 : dx < 0 ? w / 2 - ax : dy > 0 ? ay + h / 2 : h / 2 - ay);
        const rough =
          0.5 +
          0.28 * noise(key, d / 112) +
          0.18 * noise(key + 9, d / 36) +
          0.105 * noise(key + 2, d / 11) +
          0.068 * noise(key + 5, d / 3.7) +
          0.044 * noise(key + 6, d);
        const fibre =
          0.24 +
          0.105 * noise(key + 54, d / 48) +
          0.07 * noise(key + 30, d / 9) +
          0.045 * noise(key + 21, d / 1.5);
        const amount = depth * (Math.max(0.045, rough) + fibre * mix);
        const limit = Math.min(along, len - along) * 0.65;
        const offset = clamp(amount - base, -limit, limit);
        path.lineTo(ax + t * dx - (dy / len) * offset, ay + t * dy + (dx / len) * offset);
      }
    }
    path.lineTo(bx, by);
  }
  edge('Top', 389, left, top, right, top);
  edge('Right', 691, right, top, right, bottom);
  edge('Bottom', 1877, right, bottom, left, bottom);
  edge('Left', 431, left, bottom, left, top);
  path.closePath();
}
