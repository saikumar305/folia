import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHUNK_SIZE } from '../src/services/gallery.ts';
import { saveNativeDraft, type DraftDestination } from '../src/services/native-draft.ts';

test('native draft writes bounded chunks and confirms only after finish', async () => {
  const chunks: number[] = [];
  let finished = false;
  const destination: DraftDestination = {
    request: () => true,
    status: () => 'ready',
    append: () => true,
    finish: () => (finished = true),
    abort: () => assert.fail('successful save must not abort'),
  };
  const blob = new Blob([new Uint8Array(CHUNK_SIZE + 1)]);
  const toBase64 = async (b: Blob) => {
    chunks.push(b.size);
    return '';
  };
  const result = await saveNativeDraft(destination, blob, 'test.folia.zip', undefined, toBase64);
  assert.equal(result, true);
  assert.equal(finished, true);
  assert.deepEqual(chunks, [CHUNK_SIZE, 1]);
});

test('cancelled picker and failed write abort without confirming save', async () => {
  let aborted = 0;
  const destination: DraftDestination = {
    request: () => true,
    status: () => 'cancelled',
    append: () => false,
    finish: () => assert.fail('must not finish'),
    abort: () => {
      aborted++;
    },
  };
  const blob = new Blob(['draft']);
  assert.equal(await saveNativeDraft(destination, blob, 'test.folia.zip'), false);
  destination.status = () => 'ready';
  await assert.rejects(saveNativeDraft(destination, blob, 'test.folia.zip'), /write draft/);
  assert.equal(aborted, 2);
});

test('abort signal stops pending-status polling and aborts the destination', async () => {
  const controller = new AbortController();
  let aborted = 0;
  let polls = 0;
  const destination: DraftDestination = {
    request: () => true,
    status: () => {
      polls++;
      if (polls === 3) controller.abort();
      return 'pending';
    },
    append: () => assert.fail('must not append after abort'),
    finish: () => assert.fail('must not finish after abort'),
    abort: () => {
      aborted++;
    },
  };
  const result = await saveNativeDraft(
    destination,
    new Blob(['draft']),
    'test.folia.zip',
    async () => {},
    undefined,
    controller.signal,
  );
  assert.equal(result, false);
  assert.equal(polls, 3);
  assert.equal(aborted, 1);
});
