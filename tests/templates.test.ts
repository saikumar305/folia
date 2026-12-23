import { categories } from '../src/core/template-parts.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, formats, photo, type Ratio } from '../src/core/model.ts';
import { templates, compose } from '../src/core/templates.ts';
import { parseProject } from '../src/services/project-file.ts';

for (const template of templates) {
  test(template.name + ' uses editable, importable layers in every ratio', () => {
    for (const ratio of Object.keys(formats) as Ratio[]) {
      const p = blank();
      p.ratio = ratio;
      const project = compose(p, template, ['a', 'b'], new Set());
      assert.equal(project.count, 3);
      assert.equal(project.ratio, ratio);
      assert.ok(project.layers.some((l) => l.kind === 'text'));
      assert.deepEqual(p.layers, []);
      const assets = ['a', 'b'].map((id) => ({ id, file: id + '.jpg' }));
      parseProject(JSON.stringify({ format: 'Folia/1', project, assets }));
    }
  });
}
test('repeated clips retain trims without doubling audio or mutating the source', () => {
  const p = blank();
  p.layers = [{ ...photo('clip', 0, 0, 100, 100), start: 1, end: 4, muted: false }];
  p.music = { id: 'm', name: 'track', file: new Blob(), volume: 0.5 };
  const clips = new Set(['clip']);
  const first = compose(p, templates[0], ['clip'], clips);
  const next = compose(first, templates[1], ['clip'], clips);
  assert.equal(next.music, p.music);
  const frames = next.layers.filter((l) => l.kind === 'photo');
  assert.ok(frames.every((f) => f.start === 1 && f.end === 4));
  assert.equal(frames.filter((f) => !f.muted).length, 1);
  frames[0].start = 3;
  assert.ok(p.layers[0].kind === 'photo');
  assert.equal(p.layers[0].start, 1);
});
test('gallery offers distinct designs in every category with consecutive tray slots', () => {
  assert.equal(new Set(templates.map((t) => t.name)).size, templates.length);
  for (const category of categories)
    assert.ok(templates.filter((t) => t.category === category).length >= 4);
  for (const t of templates) {
    const frames = t.layers.filter((l) => l.kind === 'photo');
    assert.deepEqual(
      frames.map((f) => f.source),
      frames.map((_, i) => String(i)),
    );
    assert.ok(frames.length <= 6);
  }
});
