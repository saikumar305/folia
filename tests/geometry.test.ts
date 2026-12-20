import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, photo, WIDTH, changeRatio } from '../src/core/model.ts';
import { contains, align, crop, extent } from '../src/core/geometry.ts';

test('hit testing and bounding box follow the rotation', () => {
  const layer = photo('id', 100, 100, 120, 40, 90);
  assert.equal(contains(layer, { x: 100, y: 150 }), true);
  assert.equal(contains(layer, { x: 150, y: 100 }), false);
  assert.ok(Math.abs(extent(layer).x - 20) < 1e-6);
});
test('an edge snaps to a slide seam with an independent vertical center guide', () => {
  const layer = photo('id', 0, 0, 200, 200);
  const p = blank();
  p.layers.push(layer);
  assert.deepEqual(align(p, layer, { x: WIDTH - 96, y: 670 }, 6), { x: WIDTH, y: 675 });
  assert.equal(layer.x + layer.w / 2, WIDTH);
  align(p, layer, { x: WIDTH - 96, y: 670 }, 0);
  assert.equal(layer.x, WIDTH - 96);
});
test('nearby photos contribute guides and the selected photo cannot snap to itself', () => {
  const p = blank(),
    layer = photo('a', 399, 144, 100, 100);
  p.layers.push(layer, photo('b', 200, 200, 300, 100));
  align(p, layer, { x: 399, y: 143 }, 5);
  assert.equal(layer.x, 400);
  assert.equal(layer.y, 143);
});
test('cover crop keeps source coordinates within the image', () => {
  assert.deepEqual(crop(1600, 800, 300, 300, 1, 0.5, 0.5), { sx: 400, sy: 0, sw: 800, sh: 800 });
  assert.deepEqual(crop(1600, 800, 300, 300, 2, 1, 1), { sx: 1200, sy: 400, sw: 400, sh: 400 });
});
test('portrait to square preserves coverage and horizontal seams', () => {
  const p = blank();
  const layer = photo('id', WIDTH, 675, 2 * WIDTH, 1350);
  p.layers.push(layer);
  changeRatio(p, '1:1');
  assert.equal(layer.x, WIDTH);
  assert.equal(layer.y, 540);
  assert.equal(layer.h, 1080);
});
