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
    assert.throws(() => read({ ...base, ...invalid }), /Invalid Folia project data/);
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

test('hidden video clips are excluded from timeline alone and beside a shorter visible clip', async () => {
  const { timeline } = await import('../src/core/timeline.ts');
  const media = new Map([
    ['long', { clip: { file: new Blob(), duration: 15 } }],
    ['short', { clip: { file: new Blob(), duration: 4 } }],
  ]) as Images;
  const p = blank();
  p.layers = [{ ...photo('long', 540, 675, 1080, 1350), hidden: true, muted: false }];
  assert.deepEqual(timeline(p, media, 0), { clips: [], duration: 0 });

  const visible = { ...photo('short', 540, 675, 1080, 1350), muted: false };
  p.layers.push(visible);
  const scene = timeline(p, media, 0);
  assert.equal(scene.duration, 4);
  assert.deepEqual(
    scene.clips.map((c) => c.layer),
    [visible],
  );
});

test('shapePoint undoes flipX, flipY, and rotation for flipped mask hit-testing', async () => {
  const { shapePoint } = await import('../src/editor/art.ts');
  const frame = { ...photo('a', 100, 100, 100, 100), shape: 'Arch' as const, flipY: true };
  // Top-left corner (60, 60) maps to bottom-left (10, 90) when flipped vertically.
  assert.deepEqual(shapePoint(frame, { x: 60, y: 60 }), { x: 10, y: 90 });
  // Bottom-right corner (140, 140) maps to top-right (90, 10).
  assert.deepEqual(shapePoint(frame, { x: 140, y: 140 }), { x: 90, y: 10 });
  // Horizontal flip mirrors X around 50.
  assert.deepEqual(shapePoint({ ...frame, flipY: false, flipX: true }, { x: 60, y: 60 }), {
    x: 90,
    y: 10,
  });
  // Rotation + flipY: point (140, 100) rotated by -90° is (0, -40), flipped Y is (0, +40) -> (50, 90).
  const rotated = shapePoint({ ...frame, angle: 90, flipY: true }, { x: 140, y: 100 });
  assert.ok(Math.abs(rotated.x - 50) < 1e-6);
  assert.ok(Math.abs(rotated.y - 90) < 1e-6);
});

test('translucent multi-pass layers composite once on an offscreen surface instead of compounding alpha', async () => {
  const { needsComposite, render } = await import('../src/editor/render.ts');
  const bordered = { ...photo('a', 540, 675, 400, 300, 0, 20), opacity: 0.5 };
  assert.equal(needsComposite(bordered, 0.5), true);
  assert.equal(needsComposite({ ...bordered, border: 0 }, 0.5), false);
  assert.equal(needsComposite({ ...bordered, opacity: 1 }, 1), false);
  assert.equal(
    needsComposite({ ...bordered, border: 0, tear: { edge: 'All', depth: 40 } }, 0.5),
    true,
  );
  assert.equal(needsComposite({ ...caption('Hi', 0, 0, 100, 50), effect: 'Outline' }, 0.5), true);
  assert.equal(needsComposite({ ...caption('Hi', 0, 0, 100, 50) }, 0.5), false);

  const mainDraws: { op: string; alpha: number }[] = [];
  const bufferDraws: { op: string; alpha: number }[] = [];
  const makeCtx = (log: { op: string; alpha: number }[]) => ({
    globalAlpha: 1,
    fillStyle: '',
    imageSmoothingQuality: 'high',
    resetTransform() {},
    setTransform() {},
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1 }),
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    clearRect() {},
    fillRect() {
      log.push({ op: 'fillRect', alpha: this.globalAlpha });
    },
    drawImage() {
      log.push({ op: 'drawImage', alpha: this.globalAlpha });
    },
  });
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    document: {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => makeCtx(bufferDraws),
      }),
    },
  });
  try {
    const p = blank();
    p.count = 1;
    p.layers = [bordered];
    const surface = {
      width: 1080,
      height: 1350,
      getContext: () => makeCtx(mainDraws),
    } as unknown as HTMLCanvasElement;
    const media = new Map([['a', { naturalWidth: 400, naturalHeight: 300 }]]) as Images;
    render(surface, p, media, 0);
  } finally {
    Object.assign(globalThis, { document: previousDocument });
  }
  // Background fill + single composited drawImage on main canvas at 0.5 alpha.
  assert.deepEqual(mainDraws, [
    { op: 'fillRect', alpha: 1 },
    { op: 'drawImage', alpha: 0.5 },
  ]);
  // Border fill + image draw on the offscreen buffer both run at full opacity (1).
  assert.deepEqual(bufferDraws, [
    { op: 'fillRect', alpha: 1 },
    { op: 'drawImage', alpha: 1 },
  ]);
});

test('undo no-op does not persist or refresh and centering clamps negative x to slide 0', () => {
  const p = blank();
  const layer = photo('a', -200, 100, 100, 100);
  p.layers = [layer];
  const editor = new Editor(p, new Map() as Images);
  let persisted = 0;
  let refreshed = 0;
  editor.persist = () => {
    persisted++;
  };
  editor.refresh = () => {
    refreshed++;
  };

  editor.undo();
  editor.undo(true);
  assert.equal(persisted, 0);
  assert.equal(refreshed, 0);

  editor.selected = layer;
  editor.layerAction('center');
  assert.equal(layer.x, 540);
  assert.equal(persisted, 1);
  assert.equal(refreshed, 1);
});
