import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, photo } from '../src/core/model.ts';
import { moveSlide } from '../src/core/slide-order.ts';
import { setSlideColor, setAllColors, resizeSlides, slideColor } from '../src/core/backgrounds.ts';
import { gradients } from '../src/core/palettes.ts';
import { parseProject } from '../src/services/project-file.ts';
test('gradient stops move together and solid swatches clear only the chosen slide', () => {
  const p = blank();
  setAllColors(p, ...gradients.Dawn);
  setSlideColor(p, 1, ...gradients.Ocean);
  moveSlide(p, 1, 2);
  assert.deepEqual([slideColor(p, 2), p.gradientEnds?.[2]], gradients.Ocean);
  setSlideColor(p, 0, '#ffffff');
  assert.equal(p.gradientEnds?.[0], null);
  resizeSlides(p, 2);
  resizeSlides(p, 3);
  assert.deepEqual(p.gradientEnds, [null, gradients.Dawn[1], null]);
  setAllColors(p, '#ffffff');
  assert.equal(p.gradientEnds, undefined);
});
test('draft import validates gradient length and colors', () => {
  const project = blank();
  project.layers = [photo('a', 250, 250, 400, 400)];
  const read = (gradientEnds: unknown) =>
    parseProject(
      JSON.stringify({
        format: 'Folia/1',
        project: { ...project, gradientEnds },
        assets: [{ id: 'a', file: 'a.jpg' }],
      }),
    ).project;
  for (const [, end] of Object.values(gradients))
    assert.deepEqual(read([end, null, end]).gradientEnds, [end, null, end]);
  assert.throws(() => read(['#ffffff']));
  assert.throws(() => read([null, 'bad', null]));
});

test('resizeSlides removes gradientEnds when all remaining stops are null', () => {
  const p = blank();
  setSlideColor(p, 2, ...gradients.Ocean);
  assert.deepEqual(p.gradientEnds, [null, null, gradients.Ocean[1]]);
  resizeSlides(p, 2);
  assert.equal(p.gradientEnds, undefined);
});
