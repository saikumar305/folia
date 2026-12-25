import { isMotion, loops } from '../core/motion.ts';
import { effects } from '../core/text-effects.ts';
import { fonts, isBox } from '../core/typography.ts';
import { isShape, isSticker } from '../core/art.ts';
import { edges } from '../core/paper.ts';
import { alignments, formats, MAX_SLIDES, type Project, type TextAlign } from '../core/model.ts';
import { importImage, type Images } from './images.ts';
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
const invalid = 'Choose an intact Folia project ZIP. Leave it zipped.';
function check(ok: unknown): asserts ok {
  if (!ok) throw Error(invalid);
}

// Folia/1 uses flat, stored ZIP entries so Android can slice clips directly
// without unpacking the whole archive into memory or writing to shared storage.
export async function entries(file: File) {
  check(file.size > 30 && file.size <= 512 * 1024 * 1024);
  const files = new Map<string, Blob>();
  const decoder = new TextDecoder();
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

const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let bit = 0; bit < 8; bit++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[i] = c >>> 0;
}
const MAX_ZIP_BYTES = 512 * 1024 * 1024;
const CRC_CHUNK_BYTES = 1024 * 1024;

function crc32Update(crc: number, bytes: Uint8Array) {
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return crc;
}
export async function crc32Blob(blob: Blob, chunkSize = CRC_CHUNK_BYTES) {
  let crc = 0xffffffff;
  for (let pos = 0; pos < blob.size; pos += chunkSize) {
    crc = crc32Update(crc, new Uint8Array(await blob.slice(pos, pos + chunkSize).arrayBuffer()));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Decode data URLs directly so Android WebView CSP (default-src 'none') never blocks export.
function dataUrlToBlob(url: string) {
  const match = /^data:image\/(webp|png|jpeg);base64,(.+)$/s.exec(url);
  if (!match) throw Error('Could not package image data.');
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { ext, blob: new Blob([bytes], { type: 'image/' + match[1] }) };
}

export function draftFilename(title: string) {
  const stem =
    title
      .trim()
      .replace(/[^\p{L}\p{N}_-]+/gu, '-')
      .replace(/^-|-$/g, '') || 'folia';
  return stem + '.folia.zip';
}

async function buildStoredZip(items: { name: string; blob: Blob }[]) {
  const encoder = new TextEncoder();
  const encoded = items.map((item) => {
    if (!item.blob.size) throw Error('Cannot package an empty media file.');
    return { ...item, nameBytes: encoder.encode(item.name) };
  });
  // Preflight the exact archive size (headers + payloads + central directory + EOCD)
  // before slicing or hashing any media blobs.
  const estimated = encoded.reduce(
    (sum, item) => sum + 30 + item.nameBytes.length + item.blob.size + 46 + item.nameBytes.length,
    22,
  );
  if (estimated > MAX_ZIP_BYTES) throw Error('Draft ZIP exceeds the 512 MB limit.');

  const parts: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const item of encoded) {
    const { nameBytes, blob } = item;
    const crc = await crc32Blob(blob);
    const size = blob.size;
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    parts.push(local, blob);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);
    central.push(cd);
    offset += local.length + size;
  }
  const cdStart = offset;
  let cdSize = 0;
  for (const cd of central) {
    parts.push(cd as BlobPart);
    cdSize += cd.length;
  }
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, encoded.length, true);
  ev.setUint16(10, encoded.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, cdStart, true);
  parts.push(end);
  return new Blob(parts, { type: 'application/zip' });
}

export async function exportProjectZip(project: Project, images: Images, missingMedia = 0) {
  if (missingMedia) throw Error('Some media could not load. Reload before saving a draft ZIP.');
  const { music, ...rest } = project;
  const copy = structuredClone(rest) as Project;
  copy.title = copy.title.trim().slice(0, 55) || 'Untitled carousel';

  const usedIds = new Set<string>();
  const orderedIds: string[] = [];
  for (const layer of copy.layers) {
    if (layer.kind !== 'photo') continue;
    if (!images.has(layer.source)) {
      throw Error('Some media could not load. Reload before saving a draft ZIP.');
    }
    if (!usedIds.has(layer.source)) {
      usedIds.add(layer.source);
      orderedIds.push(layer.source);
    }
  }
  for (const id of images.keys()) {
    if (id.startsWith('sample') || usedIds.has(id)) continue;
    usedIds.add(id);
    orderedIds.push(id);
  }
  if (orderedIds.length > 64) throw Error('Folia drafts support up to 64 media files.');

  const idMap = new Map<string, string>();
  const safeIds = new Set<string>();
  const assets: Asset[] = [];
  const items: { name: string; blob: Blob }[] = [];
  let seq = 1;
  for (const sourceId of orderedIds) {
    const poster = images.get(sourceId)!;
    let safeId =
      /^[\w-]{1,64}$/.test(sourceId) && !sourceId.startsWith('sample')
        ? sourceId
        : sourceId.startsWith('sample')
          ? 'demo-' + sourceId.slice(6)
          : 'media-' + seq++;
    while (safeIds.has(safeId)) safeId = 'media-' + seq++;
    safeIds.add(safeId);
    idMap.set(sourceId, safeId);
    if (poster.clip) {
      const clip = poster.clip.file;
      if (clip.size > MAX_ZIP_BYTES) throw Error('Draft ZIP exceeds the 512 MB Folia/1 limit.');
      const header = new Uint8Array(await clip.slice(0, 12).arrayBuffer());
      const webm =
        header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3;
      const mp4 = new TextDecoder().decode(header.slice(4, 8)) === 'ftyp';
      if (!webm && !mp4) throw Error('Unsupported video container. Use MP4, MOV or WebM.');
      const extension = webm ? '.webm' : clip.type === 'video/quicktime' ? '.mov' : '.mp4';
      const file = safeId + extension;
      assets.push({ id: safeId, file });
      items.push({ name: file, blob: poster.clip.file });
    } else {
      const { ext, blob } = dataUrlToBlob(poster.src);
      const file = safeId + '.' + ext;
      assets.push({ id: safeId, file });
      items.push({ name: file, blob });
    }
  }
  for (const layer of copy.layers) {
    if (layer.kind === 'photo') layer.source = idMap.get(layer.source) ?? layer.source;
  }

  let soundtrack: Soundtrack | undefined;
  if (music) {
    if (!music.file.size) throw Error('Cannot package an empty soundtrack file.');
    const mime = SOUNDTRACK_MIME.test(music.file.type)
      ? music.file.type
      : 'application/octet-stream';
    soundtrack = {
      id: music.id,
      name: music.name.slice(0, 255),
      volume: music.volume,
      file: 'soundtrack.audio',
      mime,
    };
    items.push({ name: soundtrack.file, blob: music.file });
  }
  const manifest = new Blob(
    [JSON.stringify({ format: music ? 'Folia/2' : 'Folia/1', project: copy, assets, soundtrack })],
    { type: 'application/json' },
  );
  if (manifest.size > 128 * 1024) throw Error('Project metadata exceeds the 128 KB limit.');
  // Validate the serialized manifest through the same parser used on import.
  parseProject(await manifest.text());
  const zip = await buildStoredZip([{ name: 'project.json', blob: manifest }, ...items]);
  return { zip, name: draftFilename(copy.title) };
}
