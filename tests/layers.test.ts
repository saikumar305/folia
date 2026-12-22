import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, caption, photo, type Sticker } from '../src/core/model.ts';
import { parseProject } from '../src/services/project-file.ts';
import { Editor } from '../src/editor/editor.ts';
import type { Images } from '../src/services/images.ts';

function read(...layers: unknown[]) {
  return parseProject(
    JSON.stringify({
      format: 'Folia/1',
      assets: [{ id: 'a', file: 'a.jpg' }],
      project: { ...blank(), layers },
    }),
  ).project;
}

test('opacity, flip, lock, and hidden settings round-trip across all layer types', () => {
  const pic = {
    ...photo('a', 100, 120, 200, 240),
    opacity: 0.65,
    flipX: true,
    flipY: true,
    locked: true,
    hidden: false,
  };
  const note = { ...caption('Hi', 200, 200, 300, 100), opacity: 0.4, hidden: true };
  const sticker: Sticker = {
    kind: 'sticker',
    design: 'Right',
    color: '#223344',
    x: 300,
    y: 300,
    w: 120,
    h: 120,
    angle: 0,
    flipX: true,
    locked: false,
  };
  assert.deepEqual(read(pic, note, sticker).layers, [pic, note, sticker]);
});

test('parser rejects invalid opacity and non-boolean layer flags', () => {
  const base = photo('a', 100, 100, 100, 100);
  for (const invalid of [
    { opacity: -0.1 },
    { opacity: 1.1 },
    { opacity: '0.5' },
    { flipX: 'yes' },
    { flipY: 1 },
    { locked: 'true' },
    { hidden: null },
  ]) {
    assert.throws(() => read({ ...base, ...invalid }), /Folia project ZIP/);
  }
});

test('locked layers block move, center, reorder, and delete while duplicate unlocks the copy', () => {
  const p = blank();
  const locked = { ...photo('a', 200, 200, 100, 100), locked: true };
  const other = photo('b', 400, 400, 100, 100);
  p.layers = [locked, other];
  const editor = new Editor(p, new Map() as Images);
  editor.persist = () => {};
  editor.selected = locked;

  editor.move(locked, 500, 500, false);
  assert.equal(locked.x, 200);
  assert.equal(locked.y, 200);

  for (const action of ['center', 'front', 'back', 'remove'] as const) {
    editor.layerAction(action);
  }
  assert.deepEqual(editor.project.layers, [locked, other]);

  editor.layerAction('duplicate');
  assert.equal(editor.project.layers.length, 3);
  const copy = editor.project.layers[2];
  assert.equal(copy.locked, undefined);
  assert.equal(editor.selected, copy);
});
