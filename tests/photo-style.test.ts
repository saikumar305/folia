import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange } from '../src/core/layouts.ts';
import { blank, photo, shadowMetrics } from '../src/core/model.ts';
import { parseProject } from '../src/services/project-file.ts';

function read(layer: unknown) {
  return parseProject(
    JSON.stringify({
      format: 'Folia/1',
      assets: [{ id: 'a', file: 'a.jpg' }],
      project: { ...blank(), layers: [layer] },
    }),
  ).project;
}

test('borderColor and shadow round-trip and are rejected when invalid', () => {
  const styled = { ...photo('a', 100, 100, 200, 200, 0, 24), borderColor: '#223344', shadow: 45 };
  assert.deepEqual(read(styled).layers, [styled]);
  for (const invalid of [
    { borderColor: 'blue' },
    { borderColor: '#fff' },
    { borderColor: 123 },
    { shadow: -1 },
    { shadow: 101 },
    { shadow: 12.5 },
    { shadow: '50' },
  ]) {
    assert.throws(() => read({ ...styled, ...invalid }), /Invalid Folia project data/);
  }
});

test('shadowMetrics returns null when disabled and scales blur and offset linearly', () => {
  assert.equal(shadowMetrics(undefined, 1), null);
  assert.equal(shadowMetrics(0, 2), null);
  const half = shadowMetrics(50, 0.5);
  const full = shadowMetrics(50, 1);
  assert.ok(half && full);
  assert.equal(full.blur, half.blur * 2);
  assert.equal(full.offsetY, half.offsetY * 2);
  assert.equal(full.color, half.color);
});

test('switching layouts preserves borderColor and shadow on matching media', () => {
  const p = blank();
  p.layers = [{ ...photo('a', 100, 100, 200, 200, 0, 18), borderColor: '#ffe4c4', shadow: 60 }];
  arrange(p, ['a'], 'Full bleed');
  const layer = p.layers[0];
  assert.ok(layer.kind === 'photo');
  assert.equal(layer.borderColor, '#ffe4c4');
  assert.equal(layer.shadow, 60);
});

test('translucent shadowed images require a single compositing pass', async () => {
  const { needsComposite } = await import('../src/editor/render.ts');
  assert.equal(needsComposite({ ...photo('a', 10, 10, 100, 100), shadow: 30 }, 0.5), true);
});
