import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, photo, WIDTH, type Project, type Sticker } from '../src/core/model.ts';
import { setSlideColor, setAllColors, slideColor, resizeSlides } from '../src/core/backgrounds.ts';
import { timeline } from '../src/core/timeline.ts';
import { loops, type Motion } from '../src/core/motion.ts';
import { parseProject } from '../src/services/project-file.ts';
import { arrange, postcards } from '../src/core/layouts.ts';
import type { Images } from '../src/services/images.ts';

const read = (project: Project) =>
  parseProject(JSON.stringify({ project, format: 'Folia/1', assets: [] })).project;
function animated(motion: Motion): Sticker {
  return { kind: 'sticker', motion, ...loops[motion], x: WIDTH, y: 500, w: 220, h: 220, angle: 30 };
}

test('old projects use their original background until a single slide changes', () => {
  const p = read(blank());
  assert.equal(slideColor(p, 1), p.background);
  setSlideColor(p, 1, '#123456');
  assert.deepEqual(read(p).slideColors, ['#ffffff', '#123456', '#ffffff']);
  setAllColors(p, slideColor(p, 1));
  assert.equal(p.slideColors, undefined);
  assert.equal(slideColor(p, 0), '#123456');
});
test('removing and re-adding a slide clears stale colors and layout changes keep valid counts', () => {
  const p = blank();
  setSlideColor(p, 0, '#ababab');
  setSlideColor(p, 2, '#001122');
  resizeSlides(p, 2);
  resizeSlides(p, 3);
  assert.equal(slideColor(p, 2), p.background);
  arrange(p, ['a', 'b'], 'Full bleed');
  assert.deepEqual(p.slideColors, ['#ababab', '#ffffff']);
  postcards(p, ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.equal(p.slideColors, undefined);
});
test('only slides intersecting a loop export as video and old stickers stay still', () => {
  for (const m of Object.keys(loops) as Motion[]) {
    const p = blank();
    const sticker = animated(m);
    p.layers = [sticker];
    assert.deepEqual(read(p).layers, p.layers);
    const durations = () => [0, 1, 2].map((i) => timeline(p, new Map(), i).duration);
    assert.deepEqual(durations(), [5, 5, 0]);
    sticker.angle = 0;
    sticker.x = WIDTH - sticker.w / 2;
    assert.deepEqual(durations(), [5, 0, 0]);
    delete sticker.motion;
    assert.deepEqual(durations(), [0, 0, 0]);
  }
});
test('animation respects the trimmed video length', () => {
  const p = blank();
  p.layers = [animated('Orbit'), { ...photo('id', 400, 400, 450, 450), start: 1, end: 3 }];
  const media = new Map([['id', { clip: { file: new Blob(), duration: 12 } }]]) as Images;
  assert.equal(timeline(p, media, 0).duration, 2);
  assert.equal(timeline(p, media, 1).duration, 5);
});
test('reject invalid lengths, colors and unknown or mismatched sticker loops', () => {
  const p = blank();
  assert.throws(() => read({ ...p, slideColors: ['#ffffff'] }));
  assert.throws(() => read({ ...p, slideColors: ['#ffffff', 'red', '#aaaaaa'] }));
  assert.throws(() =>
    read({ ...p, layers: [{ ...animated('Twinkle'), motion: 'unknown' as Motion }] }),
  );
  assert.throws(() => read({ ...p, layers: [{ ...animated('Twinkle'), motion: 'Hearts' }] }));
});
