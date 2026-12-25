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

test('invalid designs and conflicting edges are rejected', () => {
  assert.throws(() => read({ ...arrow, design: 'constructor' }));
  assert.throws(() => read({ ...arrow, color: 'bad' }));
  assert.throws(() => read({ ...frame, shape: ['Oval'] }));
  assert.throws(() => read({ ...frame, shape: 'Oval', tear: { edge: 'All', depth: 50 } }));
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
    assert.throws(() => parseProject(raw), /Folia project ZIP/);
  }
  assert.throws(() => read({ ...frame, start: -1 }), /Folia project ZIP/);
  assert.throws(() => read({ ...frame, end: -0.5 }), /Folia project ZIP/);
});

test('every sticker appears in exactly one collection with a unique path', () => {
  const ids = Object.values(collections).flatMap((pack) => Object.keys(pack));
  assert.deepEqual(ids.sort(), Object.keys(stickers).sort());
  assert.equal(new Set(Object.values(stickers)).size, ids.length);
});

test('hollow only strokes glyphs and bubbly adds rounded edges before filling', async () => {
  const { paintLine } = await import('../src/editor/text-effects.ts');
  for (const effect of ['Hollow', 'Bubbly', 'Outline'] as const) {
    const l = { ...caption('Hi', 0, 0, 300, 100), effect, accent: '#123456' };
    assert.deepEqual(read(l).layers, [l]);
    const marks: string[] = [];
    const ctx = {
      save() {},
      restore() {},
      translate() {},
      scale() {},
      measureText: () => ({ width: 80 }),
      strokeStyle: '',
      strokeText() {
        marks.push(this.strokeStyle);
      },
      fillText() {
        marks.push('fill');
      },
    };
    paintLine(ctx as unknown as CanvasRenderingContext2D, l, l.value, 0, l.w, l.h);
    assert.deepEqual(
      marks,
      effect === 'Hollow'
        ? [l.color]
        : effect === 'Bubbly'
          ? [l.accent, l.color, 'fill']
          : [l.accent, 'fill'],
    );
  }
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
