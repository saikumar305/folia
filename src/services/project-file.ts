import { isMotion, loops } from '../core/motion.ts';
import { effects } from '../core/text-effects.ts';
import { fonts, isBox } from '../core/typography.ts';
import { isShape, isSticker } from '../core/art.ts';
import { edges } from '../core/paper.ts';
import { alignments, formats, MAX_SLIDES, type Project, type TextAlign } from '../core/model.ts';
import { sampleKeys, importImage, type Images } from './images.ts';
import { importVideo } from './video.ts';

type Asset = { id: string; file: string };
type Soundtrack = {
  id: string;
  name: string;
  volume: number;
  file: 'soundtrack.audio';
  mime: string;
};
const SOUNDTRACK_MIME =
  /^(audio\/[\w.+-]+|video\/(mp4|webm|ogg)|application\/(mp4|octet-stream))?$/;
const invalid = 'Invalid Folia project data.';
function check(ok: unknown): asserts ok {
  if (!ok) throw Error(invalid);
}

// Folia/1 uses flat, stored ZIP entries so legacy backups can still be reopened
// without bundling JSZip or unpacking the whole archive into memory.
export async function entries(file: File) {
  check(file.size > 30 && file.size <= 512 * 1024 * 1024);
  const files = new Map<string, Blob>();
  const decoder = new TextDecoder();
  const prefix = new DataView(await file.slice(0, 8).arrayBuffer());
  if (prefix.getUint32(0) === 0x464f4c31) {
    const size = prefix.getUint32(4);
    check(size <= 256 * 1024 && size + 8 <= file.size);
    const [raw, lengths] = JSON.parse(await file.slice(8, 8 + size).text());
    check(typeof raw === 'string' && Array.isArray(lengths));
    const { assets, soundtrack } = parseProject(raw);
    const names = assets.map((a) => a.file);
    if (soundtrack) names.push(soundtrack.file);
    check(names.length === lengths.length);
    files.set('project.json', new Blob([raw]));
    let offset = 8 + size;
    for (const [i, name] of names.entries()) {
      const length = lengths[i];
      check(
        Number.isSafeInteger(length) &&
          length > 0 &&
          length <= file.size - offset &&
          !files.has(name),
      );
      files.set(name, file.slice(offset, offset + length));
      offset += length;
    }
    check(offset === file.size);
    return files;
  }
  let pos = 0;
  while (pos + 30 <= file.size) {
    const view = new DataView(await file.slice(pos, pos + 30).arrayBuffer());
    const sig = view.getUint32(0, true);
    if (sig === 0x02014b50) return files;
    check(sig === 0x04034b50 && files.size < 66);
    check((view.getUint16(6, true) & 9) === 0 && view.getUint16(8, true) === 0);
    const size = view.getUint32(18, true),
      n = view.getUint16(26, true);
    check(size > 0 && size === view.getUint32(22, true) && n > 0 && n < 100);
    const start = pos + 30 + n + view.getUint16(28, true);
    check(start + size <= file.size);
    const name = decoder.decode(await file.slice(pos + 30, pos + 30 + n).arrayBuffer());
    check(
      /^[a-zA-Z0-9_-]+\.(json|webp|mp4|webm|mov|jpg|png|audio)$/.test(name) && !files.has(name),
    );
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
  const { format, project: p, assets, soundtrack } = parsed;
  check(
    (format === 'Folia/1' || format === 'Folia/2') &&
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
  check(
    p.gradientEnds === undefined ||
      (Array.isArray(p.gradientEnds) &&
        p.gradientEnds.length === p.count &&
        p.gradientEnds.every(
          (c) => c === null || (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)),
        )),
  );
  if (format === 'Folia/1') check(soundtrack === undefined);
  else {
    check(isRecord(soundtrack));
    check(
      typeof soundtrack.id === 'string' &&
        soundtrack.id.length > 0 &&
        soundtrack.id.length <= 64 &&
        typeof soundtrack.name === 'string' &&
        soundtrack.name.length > 0 &&
        soundtrack.name.length <= 255 &&
        typeof soundtrack.volume === 'number' &&
        Number.isFinite(soundtrack.volume) &&
        soundtrack.volume >= 0 &&
        soundtrack.volume <= 1 &&
        soundtrack.file === 'soundtrack.audio' &&
        typeof soundtrack.mime === 'string' &&
        SOUNDTRACK_MIME.test(soundtrack.mime),
    );
  }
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
    check(typeof a.file === 'string' && /^[\w-]+\.(webp|jpg|png|mp4|webm|mov)$/.test(a.file));
    ids.add(a.id);
  }
  const layerIds = new Set<string>();
  for (const l of p.layers) {
    check(isRecord(l));
    if (l.id !== undefined) {
      check(typeof l.id === 'string' && /^[\w-]{1,64}$/.test(l.id) && !layerIds.has(l.id));
      layerIds.add(l.id);
    }
    check(
      [l.x, l.y, l.w, l.h, l.angle].every(
        (x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 50000,
      ) &&
        (l.w as number) > 0 &&
        (l.h as number) > 0,
    );
    check(
      l.opacity === undefined ||
        (typeof l.opacity === 'number' &&
          Number.isFinite(l.opacity) &&
          l.opacity >= 0 &&
          l.opacity <= 1),
    );
    check(
      [l.flipX, l.flipY, l.locked, l.hidden].every(
        (flag) => flag === undefined || typeof flag === 'boolean',
      ),
    );
    if (l.kind === 'photo') {
      check(l.followsSlide === undefined || l.followsSlide === true);
      check(l.shape === undefined || isShape(l.shape));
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
          (l.source === '' || ids.has(l.source) || sampleKeys.includes(l.source)) &&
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
        l.borderColor === undefined ||
          (typeof l.borderColor === 'string' && /^#[0-9a-f]{6}$/i.test(l.borderColor)),
      );
      check(
        l.shadow === undefined ||
          (typeof l.shadow === 'number' &&
            Number.isInteger(l.shadow) &&
            l.shadow >= 0 &&
            l.shadow <= 100),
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
        l.align === undefined ||
          (typeof l.align === 'string' && alignments.includes(l.align as TextAlign)),
      );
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
        l.spacing === undefined ||
          (typeof l.spacing === 'number' &&
            Number.isInteger(l.spacing) &&
            l.spacing >= 0 &&
            l.spacing <= 60),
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
  return {
    project: p as Project,
    assets: assets as Asset[],
    soundtrack: soundtrack as Soundtrack | undefined,
  };
}

export async function openProject(file: File) {
  const files = await entries(file);
  const manifest = files.get('project.json');
  check(manifest && manifest.size <= 128 * 1024);
  const { project, assets, soundtrack } = parseProject(await manifest.text());
  if (soundtrack) {
    const audio = files.get(soundtrack.file);
    check(audio);
    project.music = {
      id: soundtrack.id,
      name: soundtrack.name,
      volume: soundtrack.volume,
      file: new File([audio], soundtrack.name, { type: soundtrack.mime }),
    };
  }
  const images: Images = new Map();
  for (const { file: name, id } of assets) {
    const blob = files.get(name);
    check(blob);
    const video = /\.(mp4|webm|mov)$/.test(name);
    const type = video
      ? name.endsWith('.mov')
        ? 'video/quicktime'
        : 'video/' + name.split('.').pop()
      : name.endsWith('.jpg')
        ? 'image/jpeg'
        : 'image/' + name.split('.').pop();
    const media = new File([blob], name, { type });
    images.set(id, video ? await importVideo(media) : await importImage(media));
  }
  return { project, images };
}
