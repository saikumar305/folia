import { timeline } from '../core/timeline.ts';
import { WIDTH, height, type Project } from '../core/model.ts';
import { render } from '../editor/render.ts';
import { canvas, type Images } from './images.ts';

export function filename(title: string, index: number, extension: 'jpg' | 'mp4' = 'jpg') {
  const stem =
    title
      .trim()
      .replace(/[^\p{L}\p{N}_-]+/gu, '-')
      .replace(/^-|-$/g, '') || 'folia';
  return stem + '-' + String(index + 1).padStart(2, '0') + '.' + extension;
}
export function validateExportMedia(p: Project, images: Images) {
  const missing = new Set(
    p.layers.filter((layer) => layer.kind === 'photo' && !images.has(layer.source)),
  );
  if (missing.size)
    throw Error(
      missing.size + ' photo or video layer(s) could not load. Reload or replace them before exporting.',
    );
}
export async function slides(
  p: Project,
  images: Images,
  progress: (n: number, fraction?: number) => void,
  signal = new AbortController().signal,
) {
  validateExportMedia(p, images);
  const files: File[] = [];
  const tile = canvas(WIDTH, height(p));
  const musicCache = new Map<Blob, Promise<AudioBuffer>>();
  for (let i = 0; i < p.count; i++) {
    signal.throwIfAborted();
    const scene = timeline(p, images, i);
    if (scene.duration) {
      progress(i + 1, 0);
      const { movie } = await import('./movie.ts');
      const data = await movie(p, images, i, scene, (f) => progress(i + 1, f), signal, musicCache);
      files.push(new File([data], filename(p.title, i, 'mp4'), { type: data.type }));
      continue;
    }
    render(tile, p, images, i);
    const data = await new Promise<Blob | null>((resolve) =>
      tile.toBlob(resolve, 'image/jpeg', 0.96),
    );
    if (!data) throw Error('Could not encode slide');
    files.push(new File([data], filename(p.title, i), { type: 'image/jpeg' }));
    progress(i + 1);
  }
  return files;
}
export async function bundle(files: File[]) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const f of files) zip.file(f.name, f);
  return zip.generateAsync({ type: 'blob' });
}
export function download(data: Blob, name: string) {
  const link = document.createElement('a');
  link.download = name;
  link.href = URL.createObjectURL(data);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
