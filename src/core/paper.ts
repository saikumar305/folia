import type { Shape } from './art.ts';
import { clamp, shadowMetrics } from './model.ts';
import { flattenShape } from './shape-path.ts';

export const edges = ['Off', 'All', 'Top', 'Bottom', 'Left', 'Right'] as const;
export type PaperEdge = (typeof edges)[number];
export type Tear = { edge: Exclude<PaperEdge, 'Off'>; depth: number };
export const defaultDepth = 55;

function hashInt(seed: number, i: number) {
  let n = Math.imul(seed ^ i, 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}

// Smooth cubic Hermite noise produces organic hand-torn curves instead of sawtooth spikes.
function smoothNoise(seed: number, pos: number) {
  const index = Math.floor(pos);
  const f = pos - index;
  const u = f * f * (3 - 2 * f);
  return hashInt(seed, index) * (1 - u) + hashInt(seed, index + 1) * u;
}

function sourceHash(source: string) {
  let hash = 17;
  for (const ch of source) hash = Math.imul(hash, 31) + ch.charCodeAt(0);
  return hash;
}

function tearProfile(key: number, d: number, depth: number, band: 0 | 1 | 2) {
  const rough =
    0.37 +
    0.26 * smoothNoise(key, d / 165) +
    0.18 * smoothNoise(key + 11, d / 54) +
    0.14 * smoothNoise(key + 23, d / 18) +
    0.07 * smoothNoise(key + 31, d / 10) +
    0.065 * smoothNoise(key + 37, d / 5.4) +
    0.024 * smoothNoise(key + 49, d / 2.2);
  // Independent pulp thickness swells into wide torn pockets and pinches to thin wisps.
  const pulpWave = clamp(
    0.48 +
      0.34 * smoothNoise(key + 71, d / 88) +
      0.22 * smoothNoise(key + 97, d / 27) +
      0.09 * smoothNoise(key + 113, d / 7.5),
    0.12,
    1.05,
  );
  const backingRim = band === 0 ? 0 : 0.14 + 0.12 * pulpWave;
  const pulpLip = band === 2 ? 0.36 * pulpWave : 0;
  return depth * (Math.max(0.03, rough) + backingRim + pulpLip);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function toHex(r: number, g: number, b: number) {
  const byte = (v: number) =>
    Math.round(clamp(v, 0, 255))
      .toString(16)
      .padStart(2, '0');
  return `#${byte(r)}${byte(g)}${byte(b)}`;
}

/** Derive cohesive outer fibrous edge, warm backing rim, cotton pulp, and inner crease colors. */
export function paperPalette(borderColor?: string) {
  const normalized = borderColor?.toLowerCase();
  if (!normalized || normalized === '#ffffff') {
    return {
      outer: '#fcfaf4',
      backing: '#dcd2bf',
      pulp: '#f6f1e6',
      crease: 'rgba(54, 40, 26, 0.24)',
      grainLight: 'rgba(255, 255, 255, 0.42)',
      grainDark: 'rgba(116, 98, 76, 0.14)',
    };
  }
  const [r, g, b] = hexToRgb(normalized);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const outer =
    lum > 0.35
      ? toHex(r + (255 - r) * 0.45, g + (255 - g) * 0.45, b + (255 - b) * 0.4)
      : toHex(r + (255 - r) * 0.28, g + (255 - g) * 0.28, b + (255 - b) * 0.24);
  const backing =
    lum > 0.35
      ? toHex(r * 0.84, g * 0.82, b * 0.78)
      : toHex(r + (255 - r) * 0.18, g + (255 - g) * 0.18, b + (255 - b) * 0.16);
  return {
    outer,
    backing,
    pulp: normalized,
    crease: lum > 0.45 ? 'rgba(40, 30, 20, 0.24)' : 'rgba(255, 250, 240, 0.22)',
    grainLight: lum > 0.45 ? 'rgba(255, 255, 255, 0.36)' : 'rgba(255, 255, 255, 0.14)',
    grainDark: lum > 0.45 ? 'rgba(84, 68, 52, 0.13)' : 'rgba(0, 0, 0, 0.2)',
  };
}

/** Blend a crisp natural lift shadow with the user's explicit shadow slider. */
export function paperShadow(userShadow: number | undefined, scale: number) {
  const explicit = shadowMetrics(userShadow, scale);
  if (explicit) return explicit;
  return {
    blur: Math.max(3, 14 * scale),
    offsetY: 4 * scale,
    color: 'rgba(24, 18, 12, 0.42)',
  };
}

function edgeWeight(edge: Tear['edge'], nx: number, ny: number) {
  if (edge === 'All') return 1;
  const dot = edge === 'Top' ? -ny : edge === 'Bottom' ? ny : edge === 'Left' ? -nx : nx;
  const t = clamp((dot - 0.18) / 0.52, 0, 1);
  return t * t * (3 - 2 * t);
}

function traceShapedPaper(
  path: Tracer,
  w: number,
  h: number,
  tear: Tear,
  source: string,
  border: number,
  band: 0 | 1 | 2,
  shape: Shape,
) {
  const pts = flattenShape(shape, w, h, 2.2);
  if (pts.length < 3) return;
  // Determine winding so normals always point outward.
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  const sign = area >= 0 ? 1 : -1;
  const depth = Math.min(
    (Math.min(w, h) - 2 * border) * 0.16,
    7 + 0.72 * clamp(tear.depth, 1, 100),
  );
  const key = sourceHash(source) ^ 2903;
  const extraInset = band === 2 ? border : 0;
  let arc = 0;

  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    if (i > 0) arc += Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tlen = Math.hypot(tx, ty) || 1;
    // Outward normal for clockwise points in y-down screen coordinates.
    const nx = (sign * ty) / tlen;
    const ny = (-sign * tx) / tlen;
    const weight = edgeWeight(tear.edge, nx, ny);
    const offset = extraInset + (weight > 0 ? tearProfile(key, arc, depth, band) * weight : 0);
    const px = clamp(curr.x - nx * offset, -w / 2, w / 2);
    const py = clamp(curr.y - ny * offset, -h / 2, h / 2);
    if (i === 0) path.moveTo(px, py);
    else path.lineTo(px, py);
  }
  path.closePath();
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
  shape?: Shape,
) {
  if (shape) {
    traceShapedPaper(path, w, h, tear, source, border, band, shape);
    return;
  }
  const inset = band === 2 ? border : 0;
  const depth = Math.min(
    (Math.min(w, h) - 2 * border) * 0.16,
    7 + 0.72 * clamp(tear.depth, 1, 100),
  );
  const hash = sourceHash(source);
  const x = w / 2 - inset;
  const y = h / 2 - inset;
  // Tight baseline keeps the visible photo aligned with its selection frame.
  const base = depth * (band === 2 ? 0.56 : band === 1 ? 0.3 : 0.25);
  const margin = (side: PaperEdge) => (tear.edge === 'All' || tear.edge === side ? base : 0);
  const left = -x + margin('Left');
  const right = x - margin('Right');
  const top = -y + margin('Top');
  const bottom = y - margin('Bottom');
  path.moveTo(left, top);
  function edge(name: PaperEdge, seed: number, ax: number, ay: number, bx: number, by: number) {
    if (tear.edge === 'All' || tear.edge === name) {
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy);
      const key = hash ^ seed;
      const steps = Math.min(2400, Math.max(12, Math.ceil(len / 1.5)));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const along = t * len;
        const d =
          along + (dx > 0 ? ax + w / 2 : dx < 0 ? w / 2 - ax : dy > 0 ? ay + h / 2 : h / 2 - ay);
        const amount = tearProfile(key, d, depth, band);
        const limit = Math.min(along, len - along) * 0.72;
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
