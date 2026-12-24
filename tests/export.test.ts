import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, photo, caption } from '../src/core/model.ts';
import { renderSlide, validateExportMedia } from '../src/services/export.ts';
import type { Images, Poster } from '../src/services/images.ts';

test('export rejects missing photos before rendering and accepts restored media', () => {
  const p = blank();
  p.layers = [photo('missing', 540, 675, 100, 100), caption('Text', 10, 10, 20, 20)];
  const images: Images = new Map();
  assert.throws(() => validateExportMedia(p, images), /1 photo or video/);
  images.set('missing', {} as Poster);
  assert.doesNotThrow(() => validateExportMedia(p, images));
});

test('individual export fails before rendering when cancelled', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    renderSlide(
      blank(),
      new Map(),
      0,
      () => assert.fail('rendered cancelled slide'),
      controller.signal,
    ),
    { name: 'AbortError' },
  );
});
