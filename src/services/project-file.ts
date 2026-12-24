import { isMotion, loops } from '../core/motion.ts';
import { effects } from '../core/text-effects.ts';
import { fonts, isBox } from '../core/typography.ts';
import { isShape, isSticker } from '../core/art.ts';
import { edges } from '../core/paper.ts';
import { formats, MAX_SLIDES, type Project } from '../core/model.ts';
import { importImage, type Images } from './images.ts';
import { importVideo } from './video.ts';

type Asset = { id: string; file: string };
const invalid = 'Choose an intact Folia project ZIP. Leave it zipped.';
function check(ok: unknown): asserts ok {
  if (!ok) throw Error(invalid);
}

// Folia/1 uses flat, stored ZIP entries so Android can slice clips directly
// without unpacking the whole archive into memory or writing to shared storage.
async function entries(file: File) {
  check(file.size > 30 && file.size <= 512 * 1024 * 1024);
  const files = new Map<string, Blob>();
  const decoder = new TextDecoder();
  let pos = 0;
  while (pos + 30 <= file.size) {
    const view = new DataView(await file.slice(pos, pos + 30).arrayBuffer());
    const sig = view.getUint32(0, true);
    if (sig === 0x02014b50) return files;
    check(sig === 0x04034b50 && files.size < 65);
    check((view.getUint16(6, true) & 9) === 0 && view.getUint16(8, true) === 0);
    const size = view.getUint32(18, true),
      n = view.getUint16(26, true);
    check(size > 0 && size === view.getUint32(22, true) && n > 0 && n < 100);
    const start = pos + 30 + n + view.getUint16(28, true);
    check(start + size <= file.size);
    const name = decoder.decode(await file.slice(pos + 30, pos + 30 + n).arrayBuffer());
    check(/^[a-zA-Z0-9_-]+\.(json|webp|mp4|jpg|png)$/.test(name) && !files.has(name));
    files.set(name, file.slice(start, start + size));
    pos = start + size;
  }
  throw Error(invalid);
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function parseProject(raw: string) {
  const parsed: unknown = JSON.parse(raw);
  check(isRecord(parsed));
  const { format, project: p, assets } = parsed;
  check(
    format === 'Folia/1' &&
      isRecord(p) &&
      !p.music &&
      (p.templateName === undefined ||
        (typeof p.templateName === 'string' && p.templateName.length <= 55)) &&
      typeof p.title === 'string' &&
      p.title.trim() &&
      p.title.length <= 55,
  );
  check(
    typeof p.ratio === 'string' &&
      Object.hasOwn(formats, p.ratio) &&
      Number.isInteger(p.count) &&
      (p.count as number) > 0 &&
      (p.count as number) <= MAX_SLIDES,
  );
  check(
    typeof p.background === 'string' &&
      /^#[0-9a-f]{6}$/i.test(p.background) &&
      Array.isArray(p.layers) &&
      p.layers.length <= 150,
  );
  check(
    p.slideColors === undefined ||
      (Array.isArray(p.slideColors) &&
        p.slideColors.length === p.count &&
        p.slideColors.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))),
  );
  check(Array.isArray(assets) && assets.length <= 64);
  const ids = new Set<string>();
  for (const a of assets) {
    check(isRecord(a));
    check(
      typeof a.id === 'string' &&
        /^[\w-]{1,64}$/.test(a.id) &&
        !a.id.startsWith('sample') &&
        !ids.has(a.id),
    );
    check(typeof a.file === 'string' && /^[\w-]+\.(webp|jpg|png|mp4)$/.test(a.file));
    ids.add(a.id);
  }
  for (const l of p.layers) {
    check(isRecord(l));
    check(
      [l.x, l.y, l.w, l.h, l.angle].every(
        (x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 50000,
      ) &&
        (l.w as number) > 0 &&
        (l.h as number) > 0,
    );
    if (l.kind === 'photo') {
      check(l.followsSlide === undefined || l.followsSlide === true);
      check(l.shape === undefined || (isShape(l.shape) && l.tear === undefined));
      if (l.tear !== undefined)
        check(
          isRecord(l.tear) &&
            typeof l.tear.edge === 'string' &&
            edges.indexOf(l.tear.edge as (typeof edges)[number]) > 0 &&
            typeof l.tear.depth === 'number' &&
            Number.isFinite(l.tear.depth) &&
            l.tear.depth >= 1 &&
            l.tear.depth <= 100,
        );
      check(
        typeof l.source === 'string' &&
          ids.has(l.source) &&
          [l.focusX, l.focusY].every(
            (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1,
          ),
      );
      check(
        typeof l.zoom === 'number' &&
          Number.isFinite(l.zoom) &&
          l.zoom >= 1 &&
          l.zoom <= 4 &&
          typeof l.border === 'number' &&
          Number.isFinite(l.border) &&
          l.border >= 0 &&
          l.border <= 90,
      );
      check(
        [l.start, l.end].every(
          (t) => t === undefined || (typeof t === 'number' && Number.isFinite(t) && t >= 0),
        ),
      );
    } else if (l.kind === 'sticker') {
      check(l.motion === undefined || (isMotion(l.motion) && loops[l.motion].design === l.design));
      check(isSticker(l.design) && typeof l.color === 'string' && /^#[0-9a-f]{6}$/i.test(l.color));
    } else {
      check(
        l.kind === 'text' &&
          typeof l.value === 'string' &&
          l.value.length <= 100 &&
          typeof l.color === 'string' &&
          /^#[0-9a-f]{6}$/i.test(l.color),
      );
      check(typeof l.font === 'string' && fonts.includes(l.font as (typeof fonts)[number]));
      check(
        l.effect === undefined ||
          (typeof l.effect === 'string' && effects.includes(l.effect as (typeof effects)[number])),
      );
      check(
        l.accent === undefined ||
          (typeof l.accent === 'string' && /^#[0-9a-f]{6}$/i.test(l.accent)),
      );
      check(
        l.wave === undefined ||
          (typeof l.wave === 'number' && Number.isInteger(l.wave) && l.wave >= 0 && l.wave <= 100),
      );
      check(
        l.cycles === undefined ||
          (typeof l.cycles === 'number' &&
            Number.isInteger(l.cycles) &&
            l.cycles >= 1 &&
            l.cycles <= 4),
      );
      if (l.box !== undefined)
        check(
          isRecord(l.box) &&
            isBox(l.box.style) &&
            typeof l.box.fill === 'string' &&
            /^#[0-9a-f]{6}$/i.test(l.box.fill),
        );
    }
  }
  return { project: p as Project, assets: assets as Asset[] };
}
export async function openProject(file: File) {
  const files = await entries(file);
  const manifest = files.get('project.json');
  check(manifest && manifest.size <= 128 * 1024);
  const { project, assets } = parseProject(await manifest.text());
  const images: Images = new Map();
  for (const { file: name, id } of assets) {
    const blob = files.get(name);
    check(blob);
    const video = name.endsWith('.mp4');
    const type = video
      ? 'video/mp4'
      : name.endsWith('.jpg')
        ? 'image/jpeg'
        : 'image/' + name.split('.').pop();
    const media = new File([blob], name, { type });
    images.set(id, video ? await importVideo(media) : await importImage(media));
  }
  return { project, images };
}
