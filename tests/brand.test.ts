import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, caption, photo } from '../src/core/model.ts';
import { applyKit, readKits, type Kit } from '../src/core/brand.ts';

const kit: Kit = {
  name: 'Travel',
  heading: 'Caveat',
  body: 'Oswald',
  paper: '#ffffff',
  ink: '#122334',
  accent: '#ab4321',
};
test('validated kits survive storage and reject unsupported fonts and colors', () => {
  assert.deepEqual(readKits(JSON.stringify([kit])), [kit]);
  for (const patch of [{ name: ' ' }, { ink: 'red' }, { body: 'Unknown' }])
    assert.throws(() => readKits(JSON.stringify([{ ...kit, ...patch }])));
});
test('brand styling respects locks, photos and optional slide backgrounds', () => {
  const p = blank();
  const title = caption('Title', 0, 0, 400, 180);
  const body = caption('Caption', 0, 0, 300, 80);
  const locked = { ...title, locked: true };
  const picture = photo('photo', 100, 100, 200, 200);
  p.layers = [title, body, locked, picture];
  p.gradientEnds = ['#abcdef'];
  const before = structuredClone([locked, picture]);
  applyKit(p, kit, false);
  assert.equal(title.font, kit.heading);
  assert.equal(body.font, kit.body);
  assert.equal(body.color, kit.ink);
  assert.deepEqual([locked, picture], before);
  assert.deepEqual(p.gradientEnds, ['#abcdef']);
  applyKit(p, kit, true);
  assert.equal(p.background, kit.paper);
  assert.equal(p.gradientEnds, undefined);
});
