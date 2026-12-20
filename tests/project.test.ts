import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, layouts, postcards } from '../src/core/layouts.ts';
import { blank, MAX_SLIDES, WIDTH, height, example } from '../src/core/model.ts';
import { History } from '../src/core/history.ts';
import { filename, bundle } from '../src/services/export.ts';
import JSZip from 'jszip';

test('panorama covers exactly the requested slides', () => {
  const p = blank();
  arrange(p, ['first', 'second'], 'Panorama');
  assert.equal(p.layers.length, 1);
  const frame = p.layers[0];
  assert.equal(frame.x - frame.w / 2, 0);
  assert.equal(frame.x + frame.w / 2, WIDTH * p.count);
});
test('automatic layouts cover every slide, including incomplete groups', () => {
  for (const style of layouts)
    for (const count of [1, 2, 4, 5, 8, 21, 61]) {
      const p = blank();
      arrange(
        p,
        Array.from({ length: count }, (_, i) => String(i)),
        style,
      );
      assert.ok(p.count <= MAX_SLIDES);
      assert.equal(
        p.layers.reduce((sum, l) => sum + l.w * l.h, 0),
        WIDTH * height(p) * p.count,
      );
    }
});
test('undo coalesces a drag, ignores clicks and discards stale redo states', () => {
  const history = new History();
  let p = example();
  history.begin(p);
  history.commit(p);
  assert.equal(history.canUndo, false);
  const start = p.layers[0].x;
  history.begin(p);
  for (let i = 0; i < 50; i++) p.layers[0].x++;
  history.commit(p);
  p = history.step(p);
  assert.equal(p.layers[0].x, start);
  assert.equal(history.canRedo, true);
  p = history.step(p, true);
  assert.equal(p.layers[0].x, start + 50);
  p = history.step(p);
  history.begin(p);
  p.title = 'New draft';
  history.commit(p);
  assert.equal(history.canRedo, false);
});
test('JPEG names sort correctly and cannot create folders', () => {
  assert.equal(filename('Trip/India', 0), 'Trip-India-01.jpg');
  assert.ok(filename('Trip', 8) < filename('Trip', 9));
  assert.equal(filename('..', 1), 'folia-02.jpg');
});
test('ZIP preserves slide order and bytes', async () => {
  const files = [0, 1, 2].map((i) => new File([String(i)], filename('demo', i)));
  const data = await bundle(files);
  const zip = await JSZip.loadAsync(await data.arrayBuffer());
  assert.deepEqual(
    Object.keys(zip.files),
    files.map((f) => f.name),
  );
  assert.equal(await zip.files[files[2].name].async('string'), '2');
});

test('postcards crosses both seams and uses each personal photo once', () => {
  const p = blank();
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  postcards(p, ids);
  assert.deepEqual(p.layers.map((l) => (l.kind === 'photo' ? l.source : '')).sort(), ids);
  for (const seam of [WIDTH, 2 * WIDTH])
    assert.ok(p.layers.some((l) => l.x - l.w / 2 < seam && l.x + l.w / 2 > seam));
});
