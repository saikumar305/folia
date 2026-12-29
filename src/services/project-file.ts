import { isMotion, loops } from '../core/motion.ts';
import { effects } from '../core/text-effects.ts';
import { fonts, isBox } from '../core/typography.ts';
import { isShape, isSticker } from '../core/art.ts';
import { edges } from '../core/paper.ts';
import { alignments, formats, MAX_SLIDES, type Project, type TextAlign } from '../core/model.ts';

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
