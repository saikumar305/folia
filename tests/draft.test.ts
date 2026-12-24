import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { History } from '../src/core/history.ts';
import { blank, caption, photo } from '../src/core/model.ts';
import { restore, save, activeKey, createRecoveryDraft } from '../src/services/draft.ts';
import type { Images, Poster } from '../src/services/images.ts';
import { Editor } from '../src/editor/editor.ts';

let failDecode = false;
class TestImage {
  src = '';
  async decode() {
    if (failDecode && this.src === 'poster') throw Error('decoder unavailable');
  }
}
beforeEach(() => {
  failDecode = false;
  Object.assign(globalThis, { indexedDB: new IDBFactory(), window: globalThis, Image: TestImage });
});
const clip = { file: new Blob(['video bytes']), duration: 3 };
function tray(): Images {
  return new Map<string, Poster>([
    ['a', { src: 'poster', clip } as Poster],
    ['b', { src: 'good' } as Poster],
  ]);
}
async function seedLegacy() {
  const p = blank();
  p.layers.push(photo('a', 10, 10, 20, 20));
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open('folia', 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore('drafts').put(
        {
          project: p,
          photos: [
            ['a', 'poster', clip],
            ['b', 'good'],
          ],
        },
        activeKey,
      );
    req.onsuccess = () => {
      req.result.close();
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
}
test('v1 opens in v2 and moves embedded media out of the draft on first save', async () => {
  await seedLegacy();
  const images: Images = new Map();
  const p = await restore(images);
  assert.ok(p);
  assert.equal(images.size, 2);
  p.title = 'Migrated';
  await save(p, images);
  const record = await new Promise<{ photos?: unknown }>((resolve, reject) => {
    const req = indexedDB.open('folia');
    req.onsuccess = () => {
      const db = req.result;
      const read = db.transaction('drafts').objectStore('drafts').get(activeKey);
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
      db.close();
    };
    req.onerror = () => reject(req.error);
  });
  assert.equal(record.photos, undefined);
  const reopened: Images = new Map();
  assert.equal((await restore(reopened))?.title, 'Migrated');
  assert.equal(await reopened.get('a')?.clip?.file.text(), 'video bytes');
});

for (const version of [1, 2])
  test(
    'v' + version + ' failed decode survives autosave and later recovers, including the clip',
    async () => {
      if (version === 1) await seedLegacy();
      else await save(blank(), tray());
      failDecode = true;
      const images: Images = new Map();
      let missing = 0;
      const p = await restore(images, (n) => (missing = n));
      assert.ok(p);
      assert.equal(missing, 1);
      assert.deepEqual([...images.keys()], ['b']);
      const e = new Editor(p, images);
      e.change(() => (p.title = 'Edited'));
      await e.finishDraft();
      failDecode = false;
      const reopened: Images = new Map();
      assert.equal((await restore(reopened))?.title, 'Edited');
      assert.equal(await reopened.get('a')?.clip?.file.text(), 'video bytes');
    },
  );

test('explicit clear deletes even failed posters and preserves other drafts', async () => {
  await save(blank(), tray());
  await save(blank(), tray(), 'import:other');
  const e = new Editor(blank(), new Map());
  e.clearDraftMedia();
  await e.finishDraft();
  const images: Images = new Map();
  await restore(images);
  assert.equal(images.size, 0);
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.open('folia');
    req.onsuccess = () => {
      const db = req.result;
      const read = db.transaction('media').objectStore('media').getAllKeys();
      read.onsuccess = () => {
        try {
          assert.deepEqual(read.result, ['import:other\0a', 'import:other\0b']);
          resolve();
        } catch (error) {
          reject(error);
        }
      };
      read.onerror = () => reject(read.error);
      db.close();
    };
    req.onerror = () => reject(req.error);
  });
});

test('a failed save prevents switching projects and a later retry saves the edits', async (t) => {
  const e = new Editor(blank(), tray());
  let switched = false,
    reported = 0;
  e.report = () => {
    reported++;
  };
  const broken = t.mock.method(indexedDB, 'open', () => {
    throw new DOMException('storage full', 'QuotaExceededError');
  });
  e.change(() => (e.project.title = 'Keep me'));
  const switchProject = async () => {
    await e.finishDraft();
    switched = true;
  };
  await assert.rejects(switchProject(), /storage full/);
  assert.equal(switched, false);
  assert.equal(reported, 1);
  broken.mock.restore();
  await switchProject();
  assert.equal(switched, true);
  assert.equal((await restore(new Map()))?.title, 'Keep me');
});

test('overlapping autosaves serialize writes and snapshot project and media before the queue runs', async (t) => {
  const e = new Editor(blank(), tray());
  const titles: string[] = [];
  const put = IDBObjectStore.prototype.put;
  t.mock.method(
    IDBObjectStore.prototype,
    'put',
    function (this: IDBObjectStore, value: unknown, key: IDBValidKey) {
      if (this.name === 'drafts')
        titles.push((value as { project: { title: string } }).project.title);
      return put.call(this, value, key);
    },
  );
  const open = t.mock.method(indexedDB, 'open');
  for (const title of ['First', 'Second', 'Last']) {
    e.change(() => (e.project.title = title));
    e.flushDraft();
  }
  e.project.title = 'Not queued';
  e.images.clear();
  await new Promise<void>((resolve) => queueMicrotask(() => queueMicrotask(resolve)));
  assert.equal(open.mock.callCount(), 1);
  await e.finishDraft();
  assert.deepEqual(titles, ['First', 'Second', 'Last']);
  const reopened: Images = new Map();
  assert.equal((await restore(reopened))?.title, 'Last');
  assert.equal(reopened.size, 2);
});

test('last slide removal survives a reload as one undo step, cleared after undo', async () => {
  const p = blank();
  p.slideColors = ['#123456', '#000000', '#ffffff'];
  p.layers = [photo('a', 2700, 500, 500, 500)];
  const before = structuredClone(p);
  const editor = new Editor(p, tray());
  editor.change(() => {
    p.count--;
    p.layers = [];
    p.slideColors?.pop();
  });
  await editor.finishDraft();
  let history = new History();
  const images: Images = new Map();
  const loaded = await restore(images, undefined, (prior) => (history = new History(prior)));
  assert.equal(loaded?.count, 2);
  const reopened = new Editor(loaded!, images);
  reopened.history = history;
  reopened.undo();
  assert.deepEqual(reopened.project, before);
  assert.equal(await images.get('a')?.clip?.file.text(), 'video bytes');
  await reopened.finishDraft();
  await restore(new Map(), undefined, () => assert.fail('stale recovery snapshot'));
});

test('clearing a text-only project survives reload and leaves the imported draft intact', async () => {
  const e = new Editor(blank(), new Map());
  e.insert(caption('Private text', 100, 100, 180, 60));
  await e.finishDraft();
  assert.equal((await restore(new Map()))?.layers.length, 1);
  const other = { ...blank(), title: 'Keep this draft' };
  await save(other, new Map(), 'import:other');
  e.clearProject();
  await e.finishDraft();
  assert.deepEqual(await restore(new Map()), blank());
  assert.equal(e.history.canUndo, false);
  assert.equal(e.selected, undefined);
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('folia');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    const record = await new Promise<{ project: typeof other }>((resolve, reject) => {
      const request = db.transaction('drafts').objectStore('drafts').get('import:other');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    assert.deepEqual(record.project, other);
  } finally {
    db.close();
  }
});

test('recovery creates a separate draft without overwriting the active one', async (t) => {
  const original = { ...blank(), title: 'Existing draft' };
  await save(original, tray());
  const broken = t.mock.method(indexedDB, 'open', () => {
    throw new DOMException('storage unavailable', 'UnknownError');
  });
  await assert.rejects(restore(new Map()), /storage unavailable/);
  await assert.rejects(createRecoveryDraft(), /storage unavailable/);
  broken.mock.restore();
  const key = await createRecoveryDraft();
  assert.notEqual(key, activeKey);
  assert.deepEqual(await restore(new Map()), original);
});
