import { test } from 'node:test';
import assert from 'node:assert/strict';
import { caption, photo } from '../src/core/model.ts';
import { intersectsSlide } from '../src/editor/render.ts';

test('tile culling retains seam-crossing and rotated photos and conservative shadow bounds', () => {
  assert.equal(intersectsSlide(photo('a', 200, 100, 100, 100), 1), false);
  assert.equal(intersectsSlide(photo('a', 1050, 100, 200, 100), 1), true);
  assert.equal(intersectsSlide(photo('a', 1000, 100, 40, 300, 90), 1), true);
  assert.equal(intersectsSlide({ ...photo('a', 950, 100, 40, 40), shadow: 100 }, 1), true);
  assert.equal(intersectsSlide(caption('Hi', 200, 100, 100, 100), 1), true);
});
