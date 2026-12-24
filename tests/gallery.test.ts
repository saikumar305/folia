import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveRenderedSlides, saveToGallery } from '../src/services/gallery.ts';

const photos = ['first', 'second', 'last'].map(
  (name) => new File([name], name + '.jpg', { type: 'image/jpeg' }),
);
const encode = (file: File) => file.text();

test('Android saves a single ordered batch, numbering slides from 1', async () => {
  const calls: string[] = [];
  const progress: number[] = [];
  await saveToGallery(
    {
      begin() {
        calls.push('start');
      },
      saveJpeg(image, n) {
        calls.push(n + '-' + image);
        return true;
      },
      share() {
        assert.fail('sharing needs a separate tap');
      },
    },
    photos,
    (n) => progress.push(n),
    encode,
  );
  assert.deepEqual(calls, ['start', '1-first', '2-second', '3-last']);
  assert.deepEqual(progress, [1, 2, 3]);
});

test('a failed write stops export and reports only completed slides', async () => {
  const saved: number[] = [];
  await assert.rejects(
    saveToGallery(
      {
        begin() {},
        saveJpeg(_image, n) {
          return n !== 2;
        },
        share() {},
      },
      photos,
      (n) => saved.push(n),
      encode,
    ),
    /slide 2/,
  );
  assert.deepEqual(saved, [1]);
});

test('streamed gallery export saves each slide before rendering the next and resumes failures', async () => {
  const events: string[] = [];
  let fail = true;
  const gallery = {
    begin: () => events.push('begin'),
    saveJpeg: (_: string, n: number) => {
      events.push('save ' + n);
      return n !== 2 || !fail;
    },
    share() {},
  };
  const render = async (i: number) => {
    events.push('render ' + i);
    return new File(['jpeg'], 'slide.jpg', { type: 'image/jpeg' });
  };
  const signal = new AbortController().signal;
  const encode = async () => 'base64';
  let saved = 0;
  const progress = (n: number) => (saved = n);
  await assert.rejects(saveRenderedSlides(gallery, 3, saved, render, progress, signal, encode));
  assert.equal(saved, 1);
  fail = false;
  await saveRenderedSlides(gallery, 3, saved, render, progress, signal, encode);
  assert.deepEqual(events, [
    'begin',
    'render 0',
    'save 1',
    'render 1',
    'save 2',
    'render 1',
    'save 2',
    'render 2',
    'save 3',
  ]);
});
