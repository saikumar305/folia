import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveSlide, slideAt } from '../src/core/slide-order.ts';
import { History } from '../src/core/history.ts';
import { blank, example, photo, WIDTH, MAX_SLIDES } from '../src/core/model.ts';
import { timeline } from '../src/core/timeline.ts';
import type { Images } from '../src/services/images.ts';
import { parseProject } from '../src/services/project-file.ts';

test('moving a slide shifts intervening layers and colors, preserving stack and edits', () => {
  const p = example();
  p.slideColors = ['#000001', '#000002', '#000003'];
  const original = structuredClone(p);
  const order = [...p.layers];
  moveSlide(p, 0, 2);
  assert.deepEqual(p.slideColors, ['#000002', '#000003', '#000001']);
  p.layers.forEach((layer, i) => {
    assert.equal(layer, order[i]);
    const prior = original.layers[i];
    assert.deepEqual(layer, { ...prior, x: prior.x + (prior.x < WIDTH ? 2 : -1) * WIDTH });
  });
  moveSlide(p, 2, 0);
  assert.deepEqual(p, original);
});

test('a spanning clip follows its center with trim and export timing intact', () => {
  const p = blank();
  const clip = { ...photo('clip', WIDTH, 300, 400, 300), start: 2, end: 6, muted: true };
  p.layers = [clip];
  const images = new Map([['clip', { clip: { file: new Blob(), duration: 12 } }]]) as Images;
  moveSlide(p, 1, 2);
  assert.equal(clip.x, 2 * WIDTH);
  assert.equal(p.layers.length, 1);
  assert.deepEqual(
    [0, 1, 2].map((i) => timeline(p, images, i).duration),
    [0, 4, 4],
  );
  assert.equal(timeline(p, images, 2).clips[0].layer.muted, true);
  assert.equal(p.slideColors, undefined);
});

test('full panoramas stay anchored and centers at the right edge keep the correct owner', () => {
  const p = blank();
  const panorama = photo('wide', 1.5 * WIDTH, 500, 3 * WIDTH, 1000);
  const edge = photo('edge', 3 * WIDTH, 500, 300, 500);
  p.layers = [panorama, edge];
  moveSlide(p, 2, 0);
  assert.equal(panorama.x, 1.5 * WIDTH);
  assert.equal(slideAt(p, edge.x), 0);
  assert.ok(Math.abs(edge.x - WIDTH) < 0.01);
});

test('one history entry restores the whole move and the project format round-trips', () => {
  const p = blank();
  p.count = MAX_SLIDES;
  p.layers = [photo('asset', 100, 200, 300, 400)];
  const prior = structuredClone(p);
  const history = new History();
  history.begin(p);
  moveSlide(p, 0, MAX_SLIDES - 1);
  assert.equal(history.commit(p), true);
  assert.equal(p.layers[0].x, (MAX_SLIDES - 1) * WIDTH + 100);
  const restored = parseProject(
    JSON.stringify({ format: 'Folia/1', project: p, assets: [{ id: 'asset', file: 'asset.jpg' }] }),
  ).project;
  assert.deepEqual(restored.layers, p.layers);
  const undone = history.step(p);
  assert.deepEqual(undone, prior);
  assert.equal(history.canUndo, false);
  assert.deepEqual(history.step(undone, true), p);
});

test('invalid and unchanged targets leave the draft intact', () => {
  const p = example();
  const original = structuredClone(p);
  for (const i of [-1, 0, 0.5, p.count, NaN]) {
    moveSlide(p, 0, i);
    moveSlide(p, i, 0);
    assert.deepEqual(p, original);
  }
});

test('a wide photo follows its slide back after a save in the middle position', () => {
  const project = blank();
  project.layers = [photo('wide', WIDTH / 2, 675, WIDTH * 3, 1350)];
  const original = structuredClone(project);
  moveSlide(project, 0, 1);
  assert.equal(project.layers[0].x, WIDTH * 1.5);
  const restored = parseProject(
    JSON.stringify({
      format: 'Folia/1',
      project,
      assets: [{ id: 'wide', file: 'wide.jpg' }],
    }),
  ).project;
  moveSlide(restored, 1, 0);
  assert.deepEqual(restored.layers, original.layers);
});
