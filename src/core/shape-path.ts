import { shapes, type Shape } from './art.ts';
import type { Point } from './model.ts';

function arcToPoints(
  x1: number,
  y1: number,
  rx: number,
  ry: number,
  largeArc: number,
  sweep: number,
  x2: number,
  y2: number,
  stepLen: number,
): Point[] {
  if (rx === 0 || ry === 0) return [{ x: x2, y: y2 }];
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const lambda = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
  if (lambda > 1) {
    const scale = Math.sqrt(lambda);
    rx *= scale;
    ry *= scale;
  }
  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const num = Math.max(0, rx2 * ry2 - rx2 * dy * dy - ry2 * dx * dx);
  const den = rx2 * dy * dy + ry2 * dx * dx;
  const sign = largeArc === sweep ? -1 : 1;
  const factor = den > 0 ? sign * Math.sqrt(num / den) : 0;
  const cxp = factor * ((rx * dy) / ry);
  const cyp = factor * (-(ry * dx) / rx);
  const cx = cxp + (x1 + x2) / 2;
  const cy = cyp + (y1 + y2) / 2;
  const start = Math.atan2((dy - cyp) / ry, (dx - cxp) / rx);
  let delta = Math.atan2((-dy - cyp) / ry, (-dx - cxp) / rx) - start;
  if (sweep === 0 && delta > 0) delta -= Math.PI * 2;
  if (sweep === 1 && delta < 0) delta += Math.PI * 2;
  const approxLen = Math.abs(delta) * Math.max(rx, ry);
  const segments = Math.max(8, Math.ceil(approxLen / stepLen));
  const out: Point[] = [];
  for (let i = 1; i <= segments; i++) {
    const a = start + (delta * i) / segments;
    out.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
  }
  return out;
}

function lineToPoints(ax: number, ay: number, bx: number, by: number, stepLen: number): Point[] {
  const len = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(1, Math.ceil(len / stepLen));
  const out: Point[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    out.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t });
  }
  return out;
}

function quadToPoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stepLen: number,
): Point[] {
  const len = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(6, Math.ceil(len / stepLen));
  const out: Point[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push({
      x: u * u * x0 + 2 * u * t * x1 + t * t * x2,
      y: u * u * y0 + 2 * u * t * y1 + t * t * y2,
    });
  }
  return out;
}

function cubicToPoints(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  stepLen: number,
): Point[] {
  const len =
    Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
  const steps = Math.max(8, Math.ceil(len / stepLen));
  const out: Point[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push({
      x: u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
      y: u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
    });
  }
  return out;
}

const tokenRe = /[MLHVQCSAZ]|-?(?:\d+\.?\d*|\.\d+)/g;

/** Flatten an SVG shape silhouette (100×100 viewBox) into clockwise layer-space points. */
export function flattenShape(shape: Shape, w: number, h: number, stepLen = 2.2): Point[] {
  const tokens = shapes[shape].match(tokenRe) ?? [];
  const sx = w / 100;
  const sy = h / 100;
  const pts: Point[] = [];
  let i = 0;
  let cmd = '';
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let lastCx = 0;
  let lastCy = 0;
  let lastCmd = '';
  const num = () => Number(tokens[i++]);
  const push = (px: number, py: number) => pts.push({ x: px - w / 2, y: py - h / 2 });

  while (i < tokens.length) {
    if (/^[A-Z]$/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === 'Z') {
      if (Math.hypot(startX - x, startY - y) > 0.5)
        for (const p of lineToPoints(x, y, startX, startY, stepLen)) push(p.x, p.y);
      x = startX;
      y = startY;
      lastCmd = cmd;
      continue;
    }
    if (cmd === 'M') {
      x = num() * sx;
      y = num() * sy;
      startX = x;
      startY = y;
      push(x, y);
      cmd = 'L';
    } else if (cmd === 'L') {
      const nx = num() * sx;
      const ny = num() * sy;
      for (const p of lineToPoints(x, y, nx, ny, stepLen)) push(p.x, p.y);
      x = nx;
      y = ny;
    } else if (cmd === 'H') {
      const nx = num() * sx;
      for (const p of lineToPoints(x, y, nx, y, stepLen)) push(p.x, p.y);
      x = nx;
    } else if (cmd === 'V') {
      const ny = num() * sy;
      for (const p of lineToPoints(x, y, x, ny, stepLen)) push(p.x, p.y);
      y = ny;
    } else if (cmd === 'Q') {
      const cx = num() * sx;
      const cy = num() * sy;
      const nx = num() * sx;
      const ny = num() * sy;
      for (const p of quadToPoints(x, y, cx, cy, nx, ny, stepLen)) push(p.x, p.y);
      x = nx;
      y = ny;
    } else if (cmd === 'C') {
      const c1x = num() * sx;
      const c1y = num() * sy;
      const c2x = num() * sx;
      const c2y = num() * sy;
      const nx = num() * sx;
      const ny = num() * sy;
      for (const p of cubicToPoints(x, y, c1x, c1y, c2x, c2y, nx, ny, stepLen)) push(p.x, p.y);
      lastCx = c2x;
      lastCy = c2y;
      x = nx;
      y = ny;
    } else if (cmd === 'S') {
      const c1x = lastCmd === 'C' || lastCmd === 'S' ? 2 * x - lastCx : x;
      const c1y = lastCmd === 'C' || lastCmd === 'S' ? 2 * y - lastCy : y;
      const c2x = num() * sx;
      const c2y = num() * sy;
      const nx = num() * sx;
      const ny = num() * sy;
      for (const p of cubicToPoints(x, y, c1x, c1y, c2x, c2y, nx, ny, stepLen)) push(p.x, p.y);
      lastCx = c2x;
      lastCy = c2y;
      x = nx;
      y = ny;
    } else if (cmd === 'A') {
      const rx = num() * sx;
      const ry = num() * sy;
      num(); // x-axis rotation is 0 for all built-in shapes
      const largeArc = num();
      const sweep = num();
      const nx = num() * sx;
      const ny = num() * sy;
      for (const p of arcToPoints(x, y, rx, ry, largeArc, sweep, nx, ny, stepLen)) push(p.x, p.y);
      x = nx;
      y = ny;
    } else {
      i++;
    }
    lastCmd = cmd;
  }

  // Drop duplicate consecutive points and ensure closed loop without trailing start duplicate.
  const clean: Point[] = [];
  for (const p of pts) {
    const prev = clean.at(-1);
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.25) clean.push(p);
  }
  if (
    clean.length > 2 &&
    Math.hypot(clean[0].x - clean.at(-1)!.x, clean[0].y - clean.at(-1)!.y) < 0.25
  )
    clean.pop();
  return clean;
}
