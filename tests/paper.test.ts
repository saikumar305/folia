import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tracePaper, type Tear } from '../src/core/paper.ts';
import { arrange } from '../src/core/layouts.ts';
import { blank, photo } from '../src/core/model.ts';
import { parseProject } from '../src/services/project-file.ts';
import { History } from '../src/core/history.ts';

function outline(tear: Tear, id = 'example', w = 1080, h = 1350, border = 0) {
  const points: number[][] = [];
  const point = (x: number, y: number) => points.push([x, y]);
  tracePaper({ moveTo: point, lineTo: point, closePath() {} }, w, h, tear, id, border, 2);
  return points;
}
test('the tear is fixed in source coordinates across redraws, frames and slides', () => {
  const tear: Tear = { edge: 'All', depth: 65 };
  const first = outline(tear);
  assert.deepEqual(outline({ ...tear }), first);
  assert.notDeepEqual(outline(tear, 'different'), first);
  assert.notDeepEqual(outline({ ...tear, depth: 42 }), first);
});
test('tearing the top leaves three sides straight', () => {
  const points = outline({ edge: 'Top', depth: 60 });
  assert.deepEqual(points.slice(-3, -1), [
    [540, 675],
    [-540, 675],
  ]);
  assert.equal(points[0][0], -540);
  assert.deepEqual(points.at(-1), points[0]);
  assert.ok(new Set(points.slice(0, -3).map((p) => p[1])).size > 100);
});
test('all edges stay inside the media for tiny, postcard and panorama frames', () => {
  for (const edge of ['All', 'Top', 'Bottom', 'Left', 'Right'] as const)
    for (const [w, h, b] of [
      [20, 30, 5],
      [640, 580, 17],
      [21600, 1350, 0],
    ]) {
      const points = outline({ edge, depth: 100 }, 'media', w, h, b);
      assert.ok(points.every(([x, y]) => Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2));
    }
});
test('undo, redo and changing layout keep independent paper settings', () => {
  const p = blank(),
    l = photo('one', 100, 100, 100, 100);
  p.layers = [l];
  const history = new History();
  history.begin(p);
  l.tear = { edge: 'Right', depth: 72 };
  history.commit(p);
  const original = history.step(p, false);
  assert.ok(!('tear' in original.layers[0]));
  const updated = history.step(original, true);
  arrange(updated, ['one'], 'Panorama');
  const a = updated.layers[0];
  assert.ok(a.kind === 'photo');
  assert.deepEqual(a.tear, l.tear);
  assert.notEqual(a.tear, l.tear);
});
test('project parser accepts legacy photos and validates torn paper settings', () => {
  const p = blank(),
    l = photo('one', 100, 100, 100, 100);
  p.layers = [l];
  function read(tear?: unknown) {
    return parseProject(
      JSON.stringify({
        format: 'Folia/1',
        assets: [{ id: 'one', file: 'one.jpg' }],
        project: { ...p, layers: [{ ...l, tear }] },
      }),
    );
  }
  assert.deepEqual(read().project, p);
  assert.doesNotThrow(() => read({ edge: 'Bottom', depth: 20 }));
  for (const tear of [
    { edge: 'Other', depth: 20 },
    { edge: 'Left', depth: -1 },
    { edge: 'Right', depth: 101 },
    null,
  ])
    assert.throws(() => read(tear));
});

test('all built-in shapes combine cleanly with torn paper inside layer bounds', async () => {
  const { shapes } = await import('../src/core/art.ts');
  const { paperPalette, paperShadow } = await import('../src/core/paper.ts');
  for (const shape of Object.keys(shapes) as (keyof typeof shapes)[]) {
    for (const edge of ['All', 'Top', 'Bottom', 'Left', 'Right'] as const) {
      const points: number[][] = [];
      const point = (x: number, y: number) => points.push([x, y]);
      tracePaper(
        { moveTo: point, lineTo: point, closePath() {} },
        420,
        360,
        { edge, depth: 75 },
        'combo',
        12,
        2,
        shape,
      );
      assert.ok(points.length > 20, `${shape}/${edge} produced too few points`);
      assert.ok(
        points.every(([x, y]) => Math.abs(x) <= 210 && Math.abs(y) <= 180),
        `${shape}/${edge} escaped bounds`,
      );
    }
  }
  const defaults = paperPalette();
  assert.notEqual(defaults.backing, defaults.pulp);
  const dark = paperPalette('#1b1d26');
  assert.equal(dark.pulp, '#1b1d26');
  assert.ok(dark.crease.startsWith('rgba(255,'));
  const natural = paperShadow(0, 1);
  assert.ok(natural.blur > 0);
  const explicit = paperShadow(80, 1);
  assert.ok(explicit.blur > natural.blur);
});
