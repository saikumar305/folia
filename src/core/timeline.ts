import { extent } from './geometry.ts';
import { WIDTH, clamp, type Photo, type Project } from './model.ts';
import type { Clip, Images } from '../services/images.ts';

export const MAX_SECONDS = 60;
export const FPS = 24;

export function trim(layer: Photo, duration: number) {
  const minimum = Math.min(0.1, duration);
  const start = clamp(layer.start ?? 0, 0, duration - minimum);
  const end = clamp(
    layer.end ?? duration,
    start + minimum,
    Math.min(start + MAX_SECONDS, duration),
  );
  return { start, end, seconds: end - start };
}
export function timeline(p: Project, images: Images, index: number) {
  const clips: { layer: Photo; clip: Clip; start: number; end: number; seconds: number }[] = [];
  for (const layer of p.layers) {
    if (layer.kind !== 'photo' || layer.hidden) continue;
    const clip = images.get(layer.source)?.clip;
    if (!clip) continue;
    const radius = extent(layer).x;
    if (layer.x + radius <= index * WIDTH || layer.x - radius >= (index + 1) * WIDTH) continue;
    clips.push({ layer, clip, ...trim(layer, clip.duration) });
  }
  const duration = clips.length ? Math.max(...clips.map((c) => c.seconds)) : p.music ? 5 : 0;
  return { clips, duration };
}
export type Timeline = ReturnType<typeof timeline>;
