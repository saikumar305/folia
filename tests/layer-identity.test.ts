import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, example, photo } from '../src/core/model.ts';
import { ensureLayerIds, isUntouchedExample } from '../src/core/layer-ids.ts';
import { Editor } from '../src/editor/editor.ts';
import { parseProject } from '../src/services/project-file.ts';

test('legacy layers receive unique identifiers without changing the untouched sample', () => {
  const p = example();
  ensureLayerIds(p);
  const ids = p.layers.map((layer) => layer.id);
  assert.equal(new Set(ids).size, p.layers.length);
  assert.equal(isUntouchedExample(p), true);
  ensureLayerIds(p);
  assert.deepEqual(
    p.layers.map((layer) => layer.id),
    ids,
  );
});

test('selection follows the same layer through reorder undo/redo and duplicates get new IDs', () => {
  const p = blank();
  p.layers = [photo('same', 100, 100, 100, 100), photo('same', 200, 200, 100, 100)];
  const editor = new Editor(p, new Map());
  editor.persist = () => {};
  editor.selected = p.layers[0];
  const originalId = editor.selected.id;
  editor.layerAction('front');
  assert.equal(editor.project.layers[1].id, originalId);
  editor.undo();
  assert.equal(editor.selected?.id, originalId);
  assert.equal(editor.project.layers[0].id, originalId);
  editor.undo(true);
  assert.equal(editor.selected?.id, originalId);
  editor.layerAction('duplicate');
  assert.notEqual(editor.selected?.id, originalId);
  assert.equal(new Set(editor.project.layers.map((layer) => layer.id)).size, 3);
});

test('duplicate IDs are rejected in imported project manifests', () => {
  const p = blank();
  p.layers = [
    { ...photo('a', 100, 100, 100, 100), id: 'same' },
    { ...photo('a', 200, 200, 100, 100), id: 'same' },
  ];
  const manifest = { format: 'Folia/1', project: p, assets: [{ id: 'a', file: 'a.jpg' }] };
  assert.throws(() => parseProject(JSON.stringify(manifest)), /Invalid Folia project data/);
});

test('isUntouchedExample checks project metadata and ignores object key order', () => {
  const reordered = example();
  reordered.layers = reordered.layers.map((layer) =>
    Object.fromEntries(Object.entries(layer).reverse()),
  ) as typeof reordered.layers;
  assert.equal(isUntouchedExample(reordered), true);

  assert.equal(isUntouchedExample({ ...example(), ratio: '1:1' }), false);
  assert.equal(isUntouchedExample({ ...example(), background: '#000000' }), false);
  assert.equal(isUntouchedExample({ ...example(), count: 4 }), false);
  assert.equal(
    isUntouchedExample({ ...example(), slideColors: ['#fff8ec', '#fff8ec', '#fff8ec'] }),
    false,
  );
  assert.equal(isUntouchedExample({ ...example(), gradientEnds: [null, null, '#112233'] }), false);
});
