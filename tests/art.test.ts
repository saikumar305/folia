import { wrapLines } from '../src/core/wrap.ts';
import { fonts, boxes } from '../src/core/typography.ts';
import { caption } from '../src/core/model.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collections, shapes, stickers } from '../src/core/art.ts';
import { blank, photo, type Sticker } from '../src/core/model.ts';
import { arrange } from '../src/core/layouts.ts';
import { parseProject } from '../src/services/project-file.ts';

const frame = photo('a', 120, 120, 240, 240);
const arrow: Sticker = {
  kind: 'sticker',
  design: 'Bend up',
  color: '#334455',
  angle: 30,
  x: 300,
  y: 200,
  w: 150,
  h: 100,
};
function read(...layers: unknown[]) {
  return parseProject(
    JSON.stringify({
      format: 'Folia/1',
      assets: [{ id: 'a', file: 'a.jpg' }],
      project: { ...blank(), layers },
    }),
  ).project;
}

test('original frames, shaped media and vector stickers survive import', () => {
  assert.deepEqual(read(frame).layers, [frame]);
  for (const shape of Object.keys(shapes)) {
    const layer = { ...frame, shape };
    assert.deepEqual(read(layer, arrow).layers, [layer, arrow]);
  }
  for (const design of Object.keys(stickers)) {
    const layer = { ...arrow, design };
    assert.deepEqual(read(layer).layers, [layer]);
  }
});

test('invalid designs are rejected and shapes combine with torn paper', () => {
  assert.throws(() => read({ ...arrow, design: 'constructor' }));
  assert.throws(() => read({ ...arrow, color: 'bad' }));
  assert.throws(() => read({ ...frame, shape: ['Oval'] }));
  const combo = { ...frame, shape: 'Oval', tear: { edge: 'All', depth: 50 } };
  assert.deepEqual(read(combo).layers, [combo]);
});

test('rearranging keeps the mask attached to its media', () => {
  const p = read({ ...frame, shape: 'Heart' });
  arrange(p, ['a'], 'Full bleed');
  const l = p.layers[0];
  assert.ok(l.kind === 'photo' && l.shape === 'Heart');
});

test('all typefaces and editable bubble styles round trip with manual line breaks', () => {
  for (const font of fonts)
    for (const style of Object.keys(boxes)) {
      const layer = {
        ...caption('Sky\ntrail', 10, 10, 620, 390, font),
        box: { style, fill: '#ffffff' },
      };
      assert.deepEqual(read(layer).layers, [layer]);
    }
});
test('rejects unknown typefaces, invalid bubble backgrounds and paths', () => {
  const layer = caption('Hello', 10, 10, 620, 390);
  assert.throws(() => read({ ...layer, font: 'unknown' }));
  assert.throws(() => read({ ...layer, box: { style: 'Cloud', fill: 'bad' } }));
  assert.throws(() => read({ ...layer, box: { style: 'constructor', fill: '#123456' } }));
});
test('wrapping respects blank lines, long words and emoji', () => {
  assert.deepEqual(
    wrapLines('a b cd\n\nabcdef', 3, (s) => s.length),
    ['a b', 'cd', '', 'abc', 'def'],
  );
  assert.deepEqual(
    wrapLines('🌱🌱', 2, (s) => s.length),
    ['🌱', '🌱'],
  );
});

test('wave settings and effects round trip on bubble text', () => {
  const layer = {
    ...caption('A lovely day', 10, 10, 300, 120),
    box: { style: 'Cloud', fill: '#ffffff' },
    wave: 65,
    cycles: 2,
    accent: '#223344',
    effect: 'Outline',
  };
  assert.deepEqual(read(layer).layers, [layer]);
  for (const invalid of [
    { wave: 101 },
    { wave: -1 },
    { cycles: 1.5 },
    { cycles: 0 },
    { effect: 'Unknown' },
    { accent: 'red' },
  ])
    assert.throws(() => read({ ...layer, ...invalid }));
});
test('wave preserves graphemes and keeps single letters centered', async () => {
  const { waveLayout } = await import('../src/core/text-effects.ts');
  const layout = waveLayout('A🌿e\u0301', 1, () => 12);
  assert.equal(layout.glyphs.length, 3);
  assert.equal(layout.width, 36);
  assert.ok(layout.glyphs[0].y < 0 && layout.glyphs[2].y > 0);
  assert.equal(waveLayout('X', 3, () => 10).glyphs[0].y, 0);
  assert.deepEqual(waveLayout('', 2, () => 0).glyphs, []);
});

test('parser rejects malformed non-object payloads and negative trim times cleanly', () => {
  for (const raw of [
    'null',
    '[]',
    '42',
    JSON.stringify({ format: 'Folia/1', assets: [], project: null }),
    JSON.stringify({ format: 'Folia/1', assets: [null], project: blank() }),
    JSON.stringify({
      format: 'Folia/1',
      assets: [{ id: 'a', file: 'a.jpg' }],
      project: { ...blank(), layers: [null] },
    }),
  ]) {
    assert.throws(() => parseProject(raw), /Invalid Folia project data/);
  }
  assert.throws(() => read({ ...frame, start: -1 }), /Invalid Folia project data/);
  assert.throws(() => read({ ...frame, end: -0.5 }), /Invalid Folia project data/);
});

test('every sticker appears in exactly one collection with a unique path', () => {
  const ids = Object.values(collections).flatMap((pack) => Object.keys(pack));
  assert.deepEqual(ids.sort(), Object.keys(stickers).sort());
  assert.equal(new Set(Object.values(stickers)).size, ids.length);
});

test('hollow only strokes glyphs, outline strokes before filling, and Bubbly is rejected', async () => {
  const { paintLine } = await import('../src/editor/text-effects.ts');
  assert.throws(() => read({ ...caption('Hi', 0, 0, 300, 100), effect: 'Bubbly' }));
  for (const effect of ['Hollow', 'Outline', 'Glow'] as const) {
    const l = { ...caption('Hi', 0, 0, 300, 100), effect, accent: '#123456' };
    assert.deepEqual(read(l).layers, [l]);
    const marks: string[] = [];
    const scales: [number, number][] = [];
    const shadows: number[] = [];
    const ctx = {
      save() {},
      restore() {},
      translate() {},
      scale(sx: number, sy: number) {
        scales.push([sx, sy]);
      },
      getTransform: () => ({ c: 0, d: 1 }),
      measureText: () => ({ width: 400 }),
      lineJoin: '',
      lineCap: '',
      shadowBlur: 0,
      shadowColor: '',
      strokeStyle: '',
      fillStyle: '',
      strokeText() {
        marks.push(this.strokeStyle);
      },
      fillText() {
        shadows.push(this.shadowBlur);
        marks.push('fill');
      },
    };
    paintLine(ctx as unknown as CanvasRenderingContext2D, l, l.value, 0, l.w, l.h);
    assert.equal(ctx.lineCap, 'round');
    assert.equal(ctx.lineJoin, 'round');
    assert.equal(scales.length, 1);
    assert.equal(scales[0][0], scales[0][1]);
    assert.ok(scales[0][0] < 1);
    assert.deepEqual(
      marks,
      effect === 'Hollow'
        ? [l.color]
        : effect === 'Outline'
          ? [l.accent, 'fill']
          : ['fill', 'fill'],
    );
    if (effect === 'Glow') {
      assert.ok(shadows[0] > 0);
      assert.equal(shadows[1], 0);
      assert.equal(ctx.shadowBlur, 0);
      assert.equal(ctx.shadowColor, 'transparent');
    }
  }
});

test('fontSpec assigns the matching generic fallback and fontGroups covers every typeface once', async () => {
  const { fontGroups, fontSpec } = await import('../src/core/typography.ts');
  const expected: Record<keyof typeof fontGroups, string> = {
    Sans: 'sans-serif',
    Display: 'sans-serif',
    Serif: 'serif',
    Handwritten: 'cursive',
    Mono: 'monospace',
  };
  const grouped = Object.values(fontGroups).flat();
  assert.deepEqual([...grouped].sort(), [...fonts].sort());
  for (const [group, members] of Object.entries(fontGroups)) {
    const fallback = expected[group as keyof typeof fontGroups];
    for (const font of members) {
      const spec = fontSpec(font, 24);
      if (font === 'monospace') assert.equal(spec, '24px monospace');
      else assert.ok(spec.endsWith(`, ${fallback}`), `${font} -> ${spec}`);
    }
  }
});

test('localFonts stay in parity with fonts.css, package.json, and font-licenses.txt', async () => {
  const fs = await import('node:fs');
  const { localFonts } = await import('../src/core/typography.ts');
  const css = fs.readFileSync(new URL('../src/styles/fonts.css', import.meta.url), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const licenses = fs.readFileSync(new URL('../public/font-licenses.txt', import.meta.url), 'utf8');
  for (const family of localFonts) {
    const slug = family.toLowerCase().replaceAll(' ', '-');
    assert.ok(css.includes(`font-family: '${family}';`), `missing @font-face for ${family}`);
    assert.ok(
      css.includes(`@fontsource/${slug}/files/${slug}-latin-400-normal.woff2`),
      `missing woff2 path for ${family}`,
    );
    assert.ok(Object.hasOwn(pkg.dependencies, `@fontsource/${slug}`), `missing dep for ${family}`);
    assert.ok(licenses.includes(`=== ${slug} ===`), `missing license entry for ${family}`);
  }
});

test('caption align round trips and rejects invalid values', () => {
  const l = caption('Hello\nworld', 100, 100, 400, 200);
  for (const align of ['left', 'center', 'right'] as const)
    assert.deepEqual(read({ ...l, align }).layers, [{ ...l, align }]);
  for (const align of ['justify', 'start', 1, null]) assert.throws(() => read({ ...l, align }));
});

test('tracking adds only interior gaps and centers clusters on the wave', async () => {
  const { waveLayout } = await import('../src/core/text-effects.ts');
  const line = waveLayout('A👩‍💻é', 1, () => 20, 14);
  assert.equal(line.width, 88);
  assert.deepEqual(
    line.glyphs.map((g) => g.x),
    [-34, 0, 34],
  );
  assert.equal(waveLayout('A', 1, () => 20, 60).width, 20);
  assert.equal(waveLayout('', 1, () => 20, 60).width, 0);
});
test('draft tracking accepts the slider range and rejects malformed gaps', () => {
  const l = caption('Hello', 200, 200, 300, 100);
  for (const spacing of [0, 14, 60])
    assert.deepEqual(read({ ...l, spacing }).layers, [{ ...l, spacing }]);
  for (const spacing of [-1, 61, 0.1, '15', null]) assert.throws(() => read({ ...l, spacing }));
});

test('3D Figures and Die-Cut & Badges packs are valid, unique, and composite when translucent', async () => {
  const { dieCut, isRichSticker, threeD } = await import('../src/core/sticker-packs.ts');
  const { needsComposite } = await import('../src/editor/render.ts');
  assert.equal(Object.keys(threeD).length, 12);
  assert.equal(Object.keys(dieCut).length, 9);
  for (const design of [...Object.keys(threeD), ...Object.keys(dieCut)]) {
    assert.ok(isRichSticker(design), design + ' should be rich');
    const layer: Sticker = { ...arrow, design: design as Sticker['design'] };
    assert.deepEqual(read(layer).layers, [layer]);
    assert.equal(needsComposite(layer, 1), false);
    assert.equal(needsComposite(layer, 0.5), true);
  }
  assert.equal(isRichSticker('Sparkle'), false);
  assert.equal(needsComposite({ ...arrow, design: 'Sparkle' }, 0.5), false);
});
