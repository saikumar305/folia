import { WIDTH, height, clamp, type Project, type Frame, type Point } from './model.ts';

export function rotate({ x, y }: Point, degrees: number) {
  const a = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
}
export function contains(frame: Frame, p: Point) {
  const d = rotate({ x: p.x - frame.x, y: p.y - frame.y }, -frame.angle);
  return Math.abs(d.x) <= frame.w / 2 && Math.abs(d.y) <= frame.h / 2;
}
export function extent(frame: Frame) {
  const a = (frame.angle * Math.PI) / 180,
    c = Math.abs(Math.cos(a)),
    s = Math.abs(Math.sin(a));
  return { x: (frame.w * c + frame.h * s) / 2, y: (frame.w * s + frame.h * c) / 2 };
}
function closest(position: number, radius: number, targets: number[], tolerance: number) {
  let offset = 0,
    guide: number | undefined;
  for (const edge of [position, position - radius, position + radius]) {
    for (const target of targets) {
      const delta = target - edge;
      if (Math.abs(delta) < tolerance) {
        offset = delta;
        guide = target;
        tolerance = Math.abs(delta);
      }
    }
  }
  return { position: position + offset, guide };
}
export function align(project: Project, frame: Frame, point: Point, tolerance: number) {
  const h = height(project);
  const xs = Array.from({ length: 2 * project.count + 1 }, (_, i) => (i * WIDTH) / 2);
  const ys = [0, h / 2, h];
  for (const other of project.layers) {
    if (other === frame) continue;
    const r = extent(other);
    xs.push(other.x, other.x - r.x, other.x + r.x);
    ys.push(other.y, other.y - r.y, other.y + r.y);
  }
  const radius = extent(frame);
  const x = closest(point.x, radius.x, xs, tolerance);
  const y = closest(point.y, radius.y, ys, tolerance);
  frame.x = clamp(x.position, 0, project.count * WIDTH);
  frame.y = clamp(y.position, 0, h);
  return { x: x.guide, y: y.guide };
}

export function crop(
  sourceWidth: number,
  sourceHeight: number,
  w: number,
  h: number,
  zoom: number,
  focusX: number,
  focusY: number,
) {
  const scale = Math.max(w / sourceWidth, h / sourceHeight) * zoom;
  const sw = w / scale,
    sh = h / scale;
  return { sx: (sourceWidth - sw) * focusX, sy: (sourceHeight - sh) * focusY, sw, sh };
}
