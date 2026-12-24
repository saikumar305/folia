import { test } from 'node:test';
import assert from 'node:assert/strict';
import { photo } from '../src/core/model.ts';
import { gesture, transformFrame, transformCrop } from '../src/core/gestures.ts';

const start = gesture([
  { x: 0, y: 0 },
  { x: 100, y: 0 },
]);
test('pinch scales and turns around the moving midpoint', () => {
  const frame = photo('id', 100, 0, 300, 200, 120);
  const end = gesture([
    { x: 20, y: 0 },
    { x: 20, y: 200 },
  ]);
  const next = transformFrame(frame, start, end);
  assert.ok(Math.abs(next.x - 20) < 1e-6);
  assert.deepEqual([next.y, next.w, next.h, next.angle], [200, 600, 400, -150]);
});
test('collapsed fingers keep valid dimensions and preserve wide panoramas', () => {
  const frame = photo('id', 0, 0, 21600, 1350);
  const collapsed = gesture([{ x: 1, y: 1 }]);
  assert.equal(transformFrame(frame, start, collapsed).w, 48);
  assert.equal(transformFrame(frame, collapsed, start).w, frame.w);
});
test('crop follows rotated axes, clamps to available pixels and anchors pinch', () => {
  const frame = photo('id', 0, 0, 100, 100, 90);
  const image = { naturalWidth: 200, naturalHeight: 100 };
  const center = gesture([{ x: 0, y: 0 }]);
  const down = gesture([{ x: 0, y: 100 }]);
  assert.deepEqual(transformCrop(frame, center, down, image), { zoom: 1, focusX: 0, focusY: 0.5 });
  frame.angle = 0;
  const end = gesture([
    { x: -50, y: 0 },
    { x: 150, y: 0 },
  ]);
  const zoomed = transformCrop(frame, start, end, image);
  assert.equal(zoomed.zoom, 2);
  assert.equal(zoomed.focusX, 2 / 3);
  assert.equal(zoomed.focusY, 0.5);
});
