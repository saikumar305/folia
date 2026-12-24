import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { blank, caption, photo } from '../src/core/model.ts';
import { Editor } from '../src/editor/editor.ts';
import { restore } from '../src/services/draft.ts';

function fixture() {
  Object.assign(globalThis, { window: globalThis, indexedDB: new IDBFactory() });
  const first = photo('sample0', 100, 120, 300, 500);
  const second = { ...first, x: 900, zoom: 2 };
  const title = caption('Top', 100, 100, 100, 100);
  const e = new Editor({ ...blank(), layers: [first, second, title] }, new Map());
  return { e, first, second, title };
}
test('a single drop preserves layer geometry, survives reload and undoes in one step', async () => {
  const { e, first, second, title } = fixture();
  const original = structuredClone(e.project);
  e.moveLayer(title, 0);
  assert.deepEqual(e.project.layers, [title, first, second]);
  await e.finishDraft();
  assert.deepEqual((await restore(new Map()))?.layers, e.project.layers);
  e.undo();
  assert.deepEqual(e.project, original);
  assert.equal(e.history.canUndo, false);
  e.undo(true);
  assert.deepEqual(e.project.layers, [title, first, second]);
  await e.finishDraft();
});
test('front, back and single-step controls retain the selected copy through undo and redo', async () => {
  const { e, first, second, title } = fixture();
  e.selected = second;
  e.layerAction('back');
  assert.deepEqual(e.project.layers, [second, first, title]);
  e.undo();
  assert.equal(e.selected, e.project.layers[1]);
  e.undo(true);
  assert.equal(e.selected, e.project.layers[0]);
  e.layerAction('forward');
  assert.deepEqual(e.project.layers, [first, second, title]);
  e.layerAction('front');
  assert.deepEqual(e.project.layers, [first, title, second]);
  e.layerAction('backward');
  assert.deepEqual(e.project.layers, [first, second, title]);
  assert.equal(e.selected, e.project.layers[1]);
  await e.finishDraft();
});
test('invalid drops and moves beyond a stack boundary leave no history entry', () => {
  const { e, first, title } = fixture();
  e.selected = first;
  e.layerAction('backward');
  e.selected = title;
  e.layerAction('front');
  e.moveLayer(first, 3);
  e.moveLayer({ ...first }, 1);
  e.moveLayer(first, 0);
  assert.equal(e.history.canUndo, false);
});
