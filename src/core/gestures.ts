import { rotate } from './geometry.ts';
import { clamp, WIDTH, type Frame, type Photo, type Point } from './model.ts';

export function gesture(points: Point[]) {
  const [a, b = a] = points;
  const x = b.x - a.x,
    y = b.y - a.y;
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    distance: Math.hypot(x, y),
    angle: (Math.atan2(y, x) * 180) / Math.PI,
  };
}
type Pose = ReturnType<typeof gesture>;
const ratio = (from: Pose, to: Pose) => (from.distance ? to.distance / from.distance : 1);

export function scaleFrame(frame: Frame, factor: number) {
  const size = Math.max(frame.w, frame.h);
  const scale = clamp(factor, Math.min(1, 48 / size), Math.max(1, (5 * WIDTH) / size));
  return { w: frame.w * scale, h: frame.h * scale };
}

export type EdgeHandle = 'top' | 'right' | 'bottom' | 'left';
export function isEdgeHandle(value: string | undefined): value is EdgeHandle {
  return value === 'top' || value === 'right' || value === 'bottom' || value === 'left';
}

/** Resize one side of a frame while keeping the opposite side anchored, including when rotated. */
export function resizeEdge(frame: Frame, edge: EdgeHandle, delta: Point) {
  const local = rotate(delta, -frame.angle);
  let { w, h } = frame;
  let cx = 0;
  let cy = 0;
  if (edge === 'right') {
    w = Math.max(30, frame.w + local.x);
    cx = (w - frame.w) / 2;
  } else if (edge === 'left') {
    w = Math.max(30, frame.w - local.x);
    cx = -(w - frame.w) / 2;
  } else if (edge === 'bottom') {
    h = Math.max(20, frame.h + local.y);
    cy = (h - frame.h) / 2;
  } else {
    h = Math.max(20, frame.h - local.y);
    cy = -(h - frame.h) / 2;
  }
  const shift = rotate({ x: cx, y: cy }, frame.angle);
  return { x: frame.x + shift.x, y: frame.y + shift.y, w, h };
}

// Apply the same similarity transform to the frame and the fingers' midpoint.
export function transformFrame(frame: Frame, from: Pose, to: Pose): Frame {
  const size = scaleFrame(frame, ratio(from, to));
  const turn = to.angle - from.angle;
  const offset = rotate({ x: frame.x - from.x, y: frame.y - from.y }, turn);
  const scale = size.w / frame.w;
  return {
    ...size,
    x: to.x + offset.x * scale,
    y: to.y + offset.y * scale,
    angle: ((frame.angle + turn + 540) % 360) - 180,
  };
}

export function transformCrop(
  frame: Photo,
  from: Pose,
  to: Pose,
  image: { naturalWidth: number; naturalHeight: number },
) {
  const border = Math.min(frame.border, Math.min(frame.w, frame.h) / 4);
  const w = frame.w - 2 * border,
    h = frame.h - 2 * border;
  const { naturalWidth: iw, naturalHeight: ih } = image;
  const fit = Math.max(w / iw, h / ih);
  const zoom = clamp(frame.zoom * ratio(from, to), 1, 4);
  const local = (p: Point) => {
    const d = rotate({ x: p.x - frame.x, y: p.y - frame.y }, -frame.angle);
    return { x: frame.flipX ? -d.x : d.x, y: frame.flipY ? -d.y : d.y };
  };
  const a = local(from),
    b = local(to);
  // Keep the source pixel under the pinch anchored, until a crop edge is reached.
  function focus(length: number, source: number, value: number, start: number, end: number) {
    const overflow = source * fit * zoom - length;
    if (overflow < 1e-6) return value;
    const pixel = (start + length / 2 + (source * fit * frame.zoom - length) * value) / frame.zoom;
    return clamp((pixel * zoom - end - length / 2) / overflow, 0, 1);
  }
  return {
    zoom,
    focusX: focus(w, iw, frame.focusX, a.x, b.x),
    focusY: focus(h, ih, frame.focusY, a.y, b.y),
  };
}
