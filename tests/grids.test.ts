import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applySlideGrid, gridFrames, gridPresets, isSlideEmpty } from '../src/core/layouts.ts';
import { blank, caption, height, isEmptySlot, photo, WIDTH } from '../src/core/model.ts';
import { validateExportMedia } from '../src/services/export.ts';
import { parseProject } from '../src/services/project-file.ts';
import type { Images } from '../src/services/images.ts';

test('all grid presets tile the target slide exactly with zero gap and margin', () => {
  const p = blank();
  const h = height(p);
  for (const preset of gridPresets) {
    const frames = gridFrames(p, 1, preset.id, 0, 0);
    assert.equal(frames.length, preset.cells.length);
    const area = frames.reduce((sum, frame) => sum + frame.w * frame.h, 0);
    assert.ok(Math.abs(area - WIDTH * h) < 0.01, `${preset.id} area mismatch: ${area}`);
    for (const frame of frames) {
      assert.ok(isEmptySlot(frame));
      assert.ok(frame.x - frame.w / 2 >= WIDTH - 0.01);
      assert.ok(frame.x + frame.w / 2 <= 2 * WIDTH + 0.01);
      assert.ok(frame.y - frame.h / 2 >= -0.01);
      assert.ok(frame.y + frame.h / 2 <= h + 0.01);
    }
  }
});

test('gridFrames applies exact outer margin and internal gap', () => {
  const p = blank();
  const h = height(p);
  const gap = 20;
  const margin = 30;
  const [tl, tr, bl, br] = gridFrames(p, 0, 'grid-4', gap, margin);
  assert.equal(tl.x - tl.w / 2, margin);
  assert.equal(tl.y - tl.h / 2, margin);
  assert.equal(tr.x + tr.w / 2, WIDTH - margin);
  assert.equal(bl.y + bl.h / 2, h - margin);
  assert.ok(Math.abs(tr.x - tr.w / 2 - (tl.x + tl.w / 2) - gap) < 0.01);
  assert.ok(Math.abs(bl.y - bl.h / 2 - (tl.y + tl.h / 2) - gap) < 0.01);
  assert.ok(Math.abs(br.x - br.w / 2 - (bl.x + bl.w / 2) - gap) < 0.01);
});

test('applySlideGrid preserves existing slide photos, overlays, and other slides', () => {
  const p = blank();
  assert.equal(isSlideEmpty(p, 0), true);
  assert.equal(isSlideEmpty(p, 1), true);

  const slide1Photo = photo('a', WIDTH / 2, height(p) / 2, WIDTH, height(p));
  slide1Photo.shape = 'Oval';
  slide1Photo.borderColor = '#112233';
  const slide2Photo = photo('b', 1.5 * WIDTH, height(p) / 2, WIDTH, height(p));
  const title = caption('Cover', WIDTH / 2, 200, 600, 120);
  p.layers.push(slide1Photo, slide2Photo, title);
  assert.equal(isSlideEmpty(p, 0), false);
  assert.equal(isSlideEmpty(p, 2), true);

  const res = applySlideGrid(p, 0, 'grid-4', 12, 0);
  assert.equal(res.empty, 3);
  assert.equal(res.trimmed, 0);
  assert.equal(p.layers.at(-1), title, 'text overlay stays on top');
  assert.ok(p.layers.includes(slide2Photo), 'other slide untouched');
  const slide1Layers = p.layers.filter((l) => l.kind === 'photo' && l.x < WIDTH);
  assert.equal(slide1Layers.length, 4);
  assert.equal(slide1Layers[0].kind === 'photo' && slide1Layers[0].source, 'a');
  assert.equal(slide1Layers[0].kind === 'photo' && slide1Layers[0].shape, 'Oval');
  assert.equal(slide1Layers[0].kind === 'photo' && slide1Layers[0].borderColor, '#112233');
  assert.equal(slide1Layers.slice(1).filter(isEmptySlot).length, 3);
  assert.equal(isSlideEmpty(p, 0), false);
  assert.equal(isSlideEmpty(p, 2), true);
});

test('applySlideGrid keeps locked photos and reports trimmed count', () => {
  const p = blank();
  const locked = photo('locked', WIDTH / 2, height(p) / 2, 200, 200);
  locked.locked = true;
  p.layers.push(
    locked,
    photo('p1', 200, 200, 100, 100),
    photo('p2', 400, 200, 100, 100),
    photo('p3', 600, 200, 100, 100),
  );
  const res = applySlideGrid(p, 0, 'cols-2', 0, 0);
  assert.equal(res.trimmed, 1);
  assert.equal(res.empty, 0);
  assert.ok(p.layers.includes(locked));
});

test('export validation and project parser accept empty grid slots', () => {
  const p = blank();
  applySlideGrid(p, 0, 'cols-2', 0, 0);
  const images = new Map() as Images;
  assert.doesNotThrow(() => validateExportMedia(p, images));

  const parsed = parseProject(JSON.stringify({ format: 'Folia/1', project: p, assets: [] }));
  assert.equal(parsed.project.layers.filter(isEmptySlot).length, 2);

  p.layers.push(photo('missing-id', 200, 200, 100, 100));
  assert.throws(() => validateExportMedia(p, images), /1 photo or video/);
  assert.throws(
    () => parseProject(JSON.stringify({ format: 'Folia/1', project: p, assets: [] })),
    /Invalid Folia project data/,
  );
});

test('applySlideGrid preserves a spanning Panorama and seam-crossing photos', () => {
  const p = blank();
  const panorama = photo('pano', 1.5 * WIDTH, height(p) / 2, 3 * WIDTH, height(p));
  const seamPhoto = photo('seam', WIDTH, height(p) / 2, 600, 600);
  const slide2Photo = photo('s2', 1.5 * WIDTH, height(p) / 2, WIDTH, height(p));
  p.layers.push(panorama, seamPhoto, slide2Photo);

  const res = applySlideGrid(p, 1, 'grid-4', 0, 0);
  assert.equal(res.empty, 3);
  assert.ok(p.layers.includes(panorama), '3-slide Panorama must stay intact');
  assert.equal(panorama.w, 3 * WIDTH);
  assert.equal(panorama.x, 1.5 * WIDTH);
  assert.ok(p.layers.includes(seamPhoto), 'seam-crossing photo must stay intact');
  assert.ok(!p.layers.includes(slide2Photo), 'contained slide 2 photo placed into grid');
});
