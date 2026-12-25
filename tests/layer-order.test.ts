import { test } from 'node:test';
import assert from 'node:assert/strict';
import { caption, photo, type Layer } from '../src/core/model.ts';
import { reorderLayers } from '../src/core/layer-order.ts';
test('front-first row drops preserve layer references, visibility and coordinates', () => {
  const back = photo('a', 30, 20, 40, 50),
    mid = { ...caption('Name', 50, 25, 60, 40), hidden: true },
    front = photo('b', 25, 30, 50, 50);
  const layers: Layer[] = [back, mid, front];
  const snapshot = structuredClone(layers);
  assert.ok(reorderLayers(layers, back, 0));
  assert.equal(layers[2], back);
  assert.ok(reorderLayers(layers, mid, 1));
  assert.deepEqual(layers, [front, mid, back]);
  assert.ok(reorderLayers(layers, front, 0));
  assert.ok(reorderLayers(layers, mid, 1));
  assert.deepEqual(layers, snapshot);
});
test('locked, stale and out-of-range drops leave the stack alone', () => {
  const a = photo('a', 30, 20, 40, 50),
    b = { ...a, locked: true };
  const layers = [a, b];
  for (const row of [-1, 2, 0.5, 1]) assert.equal(reorderLayers(layers, a, row), false);
  assert.equal(reorderLayers(layers, b, 1), false);
  assert.equal(reorderLayers(layers, { ...a }, 0), false);
  assert.deepEqual(layers, [a, b]);
});
