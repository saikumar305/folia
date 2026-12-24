import { slideColor } from './backgrounds.ts';
import { clamp, WIDTH, type Photo, type Project } from './model.ts';

export function slideAt(project: Project, x: number) {
  return clamp(Math.floor(x / WIDTH), 0, project.count - 1);
}

function spansCarousel(layer: Photo, width: number) {
  return layer.angle === 0 && layer.x - layer.w / 2 <= 0 && layer.x + layer.w / 2 >= width;
}

// Each layer stays editable and retains its position in the global stacking order.
export function moveSlide(p: Project, from: number, to: number) {
  if (from === to || ![from, to].every((i) => Number.isInteger(i) && i >= 0 && i < p.count)) return;
  const order = Array.from({ length: p.count }, (_, i) => i);
  order.splice(to, 0, ...order.splice(from, 1));
  if (p.slideColors) p.slideColors = order.map((i) => slideColor(p, i));
  if (p.gradientEnds) p.gradientEnds = order.map((i) => p.gradientEnds![i]);
  const width = p.count * WIDTH;
  for (const layer of p.layers) {
    if (layer.kind === 'photo' && !layer.followsSlide && spansCarousel(layer, width)) continue;
    const owner = slideAt(p, layer.x);
    const destination = order.indexOf(owner);
    if (owner === destination) continue;
    // A center on the outer right edge must remain inside its new slide.
    const offset = clamp(layer.x - owner * WIDTH, 0, WIDTH - 0.000001);
    layer.x = destination * WIDTH + offset;
    // Moving a wide photo into the middle can make it look like a panorama.
    // Remember its ownership across saves until geometry alone suffices again.
    if (layer.kind === 'photo') {
      if (spansCarousel(layer, width)) layer.followsSlide = true;
      else delete layer.followsSlide;
    }
  }
}
