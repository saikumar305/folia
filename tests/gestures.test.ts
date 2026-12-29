import { test } from 'node:test';
import assert from 'node:assert/strict';
import { photo } from '../src/core/model.ts';
import { gesture, resizeEdge, transformFrame, transformCrop } from '../src/core/gestures.ts';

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
test('all 4 edge handles resize independently and keep the opposite side anchored', () => {
  const frame = photo('id', 500, 400, 200, 100, 0);

  const right = resizeEdge(frame, 'right', { x: 40, y: 0 });
  assert.deepEqual(right, { x: 520, y: 400, w: 240, h: 100 });
  assert.equal(right.x - right.w / 2, 400);

  const left = resizeEdge(frame, 'left', { x: -40, y: 0 });
  assert.deepEqual(left, { x: 480, y: 400, w: 240, h: 100 });
  assert.equal(left.x + left.w / 2, 600);

  const bottom = resizeEdge(frame, 'bottom', { x: 0, y: 50 });
  assert.deepEqual(bottom, { x: 500, y: 425, w: 200, h: 150 });
  assert.equal(bottom.y - bottom.h / 2, 350);

  const top = resizeEdge(frame, 'top', { x: 0, y: -50 });
  assert.deepEqual(top, { x: 500, y: 375, w: 200, h: 150 });
  assert.equal(top.y + top.h / 2, 450);

  // Clamping past minimum still keeps the opposite edge anchored.
  const clampedLeft = resizeEdge(frame, 'left', { x: 300, y: 0 });
  assert.equal(clampedLeft.w, 30);
  assert.equal(clampedLeft.x + clampedLeft.w / 2, 600);

  const clampedTop = resizeEdge(frame, 'top', { x: 0, y: 300 });
  assert.equal(clampedTop.h, 20);
  assert.equal(clampedTop.y + clampedTop.h / 2, 450);

  // Rotated 90°: local +x points world +y, so dragging local right down anchors local left (world top).
  const rotated = photo('id', 500, 400, 200, 100, 90);
  const rotRight = resizeEdge(rotated, 'right', { x: 0, y: 40 });
  assert.ok(Math.abs(rotRight.x - 500) < 1e-6);
  assert.ok(Math.abs(rotRight.y - 420) < 1e-6);
  assert.equal(rotRight.w, 240);
  assert.ok(Math.abs(rotRight.y - rotRight.w / 2 - 300) < 1e-6);
});
