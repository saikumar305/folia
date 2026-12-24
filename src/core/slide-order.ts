import { slideColor } from './backgrounds.ts';
import { clamp, WIDTH, type Project } from './model.ts';

export function slideAt(project: Project, x: number) {
  return clamp(Math.floor(x / WIDTH), 0, project.count - 1);
}

// Each layer stays editable and retains its position in the global stacking order.
export function moveSlide(p: Project, from: number, to: number) {
  if (from === to || ![from, to].every((i) => Number.isInteger(i) && i >= 0 && i < p.count)) return;
  const order = Array.from({ length: p.count }, (_, i) => i);
  order.splice(to, 0, ...order.splice(from, 1));
  if (p.slideColors) p.slideColors = order.map((i) => slideColor(p, i));
  const width = p.count * WIDTH;
  for (const layer of p.layers) {
    if (
      layer.kind === 'photo' &&
      layer.angle === 0 &&
      layer.x - layer.w / 2 <= 0 &&
      layer.x + layer.w / 2 >= width
    )
      continue;
    const owner = slideAt(p, layer.x);
    const destination = order.indexOf(owner);
    if (owner === destination) continue;
    // A center on the outer right edge must remain inside its new slide.
    const offset = clamp(layer.x - owner * WIDTH, 0, WIDTH - 0.000001);
    layer.x = destination * WIDTH + offset;
  }
}
