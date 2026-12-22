import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, photo, WIDTH } from '../src/core/model.ts';
import { timeline, trim } from '../src/core/timeline.ts';
import { arrange, postcards } from '../src/core/layouts.ts';
import { filename } from '../src/services/export.ts';
import type { Images } from '../src/services/images.ts';
import { saveToGallery, CHUNK_SIZE, type Gallery } from '../src/services/gallery.ts';

const clip = photo('clip', 540, 675, 1080, 1350);
const media = new Map([['clip', { clip: { file: new Blob(), duration: 12 } }]]) as Images;

test('a clip stops exactly at a seam and leaves the adjacent still a JPEG', () => {
  const p = blank();
  p.layers = [clip, photo('still', 1620, 675, 1080, 1350)];
  assert.equal(timeline(p, media, 0).duration, 12);
  assert.equal(timeline(p, media, 1).duration, 0);
  assert.equal(filename('Trip', 0, 'mp4'), 'Trip-01.mp4');
  assert.equal(filename('Trip', 1), 'Trip-02.jpg');
});

test('a spanning clip animates both sides using identical trim points', () => {
  const p = blank();
  p.layers = [{ ...clip, x: WIDTH, start: 2.5, end: 6, muted: true }];
  for (const index of [0, 1]) {
    const slide = timeline(p, media, index);
    assert.equal(slide.duration, 3.5);
    assert.equal(slide.clips[0].start, 2.5);
    assert.equal(slide.clips[0].layer.muted, true);
  }
  assert.equal(timeline(p, media, 2).duration, 0);
});
test('the longest active clip sets the slide length, with a 60-second trim cap', () => {
  const p = blank();
  p.layers = [
    { ...clip, end: 2 },
    { ...clip, start: 2, end: 10 },
  ];
  assert.equal(timeline(p, media, 0).duration, 8);
  assert.deepEqual(trim({ ...clip, start: 30 }, 210), { start: 30, end: 90, seconds: 60 });
  assert.ok(trim({ ...clip, start: 9, end: 1 }, 10).seconds > 0);
});
test('music animates stills for five seconds without overriding video duration', () => {
  const p = blank();
  p.layers = [clip];
  p.music = { file: new Blob(), name: 'song', volume: 0.5, id: '1' };
  assert.equal(timeline(p, media, 0).duration, 12);
  assert.equal(timeline(p, media, 1).duration, 5);
});
test('changing templates preserves a trimmed and muted video', () => {
  const p = blank();
  const sources = ['clip', 'a', 'b', 'c', 'd', 'e'];
  p.layers = [{ ...clip, start: 5, end: 7, muted: true }];
  arrange(p, sources, 'Diptych');
  postcards(p, sources);
  assert.equal(timeline(p, media, 0).duration, 2);
  assert.equal(timeline(p, media, 0).clips[0].layer.muted, true);
});

const file = new File(['x'.repeat(CHUNK_SIZE + 5)], 'video.mp4', { type: 'video/mp4' });
const encode = (part: File) => part.text();
function bridge(fail = false) {
  const events: string[] = [];
  const gallery: Gallery = {
    begin() {
      events.push('begin');
    },
    startVideo(n) {
      events.push('video ' + n);
      return true;
    },
    appendVideo(data) {
      events.push('chunk ' + data.length);
      return !(fail && data.length === 5);
    },
    finishVideo(publish) {
      events.push(publish ? 'publish' : 'discard');
      return publish;
    },
    saveJpeg(_data, n) {
      events.push('jpeg ' + n);
      return true;
    },
    share() {
      throw Error('Unexpected share');
    },
  };
  return { gallery, events };
}
test('native export writes bounded video chunks then a numbered JPEG', async () => {
  const { gallery, events } = bridge();
  await saveToGallery(
    gallery,
    [file, new File(['y'], 'still.jpg', { type: 'image/jpeg' })],
    () => {},
    encode,
  );
  assert.deepEqual(events, [
    'begin',
    'video 1',
    'chunk ' + CHUNK_SIZE,
    'chunk 5',
    'publish',
    'jpeg 2',
  ]);
});
test('native export discards an incomplete video without reporting success', async () => {
  const { gallery, events } = bridge(true);
  await assert.rejects(
    saveToGallery(gallery, [file], () => assert.fail('premature success'), encode),
    /slide 1/,
  );
  assert.equal(events.at(-1), 'discard');
});

test('audio fallback playback clamps offsets and durations within the decoded buffer', async () => {
  const { clipPlayback } = await import('../src/services/sound.ts');
  assert.deepEqual(clipPlayback(10, 2, 4), { offset: 2, length: 4 });
  assert.deepEqual(clipPlayback(10, 8, 5), { offset: 8, length: 2 });
  assert.equal(clipPlayback(10, 10, 2), null);
  assert.equal(clipPlayback(10, 12, 2), null);
  assert.deepEqual(clipPlayback(10, -1, 3), { offset: 0, length: 3 });
  assert.equal(clipPlayback(0, 0, 2, true), null);
  assert.deepEqual(clipPlayback(4, 5, 10, true), { offset: 1, length: 10 });
});

test('layerAction ignores stale selected layers instead of deleting the last layer', async () => {
  const { Editor } = await import('../src/editor/editor.ts');
  const p = blank();
  const kept = photo('a', 100, 100, 100, 100);
  p.layers = [kept];
  const editor = new Editor(p, new Map() as Images);
  editor.selected = photo('stale', 200, 200, 100, 100);
  editor.layerAction('remove');
  assert.deepEqual(editor.project.layers, [kept]);
  assert.equal(editor.selected, undefined);
});
