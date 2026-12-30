import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { importImage, MAX_IMAGE_BYTES } from '../src/services/images.ts';
import { importVideo, MAX_VIDEO_BYTES } from '../src/services/video.ts';
import { MAX_AUDIO_BYTES } from '../src/core/timeline.ts';

function oversizedFile(size: number, name: string, type: string) {
  return { size, name, type } as unknown as File;
}

test('media importers reject oversized files before allocating object URLs or buffers', async () => {
  assert.equal(MAX_IMAGE_BYTES, 50 * 1024 * 1024);
  assert.equal(MAX_AUDIO_BYTES, 50 * 1024 * 1024);
  assert.equal(MAX_VIDEO_BYTES, 512 * 1024 * 1024);
  await assert.rejects(
    () => importImage(oversizedFile(MAX_IMAGE_BYTES + 1, 'huge.png', 'image/png')),
    /Image is too large/,
  );
  await assert.rejects(
    () => importVideo(oversizedFile(MAX_VIDEO_BYTES + 1, 'huge.mp4', 'video/mp4')),
    /Video is too large/,
  );
});

test('index.html defines a strict offline Content-Security-Policy meta tag', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /script-src 'self' 'wasm-unsafe-eval'/);
  assert.match(html, /frame-src 'none'/);
  assert.match(html, /base-uri 'none'/);
  assert.match(html, /form-action 'none'/);
  assert.doesNotMatch(html, /https?:\/\//);
});

test('LocalEditor rejects .. traversal and PendingMedia caps total video bytes', () => {
  const localEditor = fs.readFileSync(
    new URL('../android/app/src/main/java/in/saikumar/folia/LocalEditor.java', import.meta.url),
    'utf8',
  );
  assert.match(localEditor, /!path\.contains\("\.\."\)/);
  assert.match(localEditor, /onRenderProcessGone/);
  assert.match(localEditor, /form-action 'none'/);

  const pendingMedia = fs.readFileSync(
    new URL('../android/app/src/main/java/in/saikumar/folia/PendingMedia.java', import.meta.url),
    'utf8',
  );
  assert.match(pendingMedia, /MAX_VIDEO_BYTES\s*=\s*512L\s*\*\s*1024L\s*\*\s*1024L/);
  assert.match(pendingMedia, /bytes \+ data\.length > MAX_VIDEO_BYTES/);
});

test('legacy oversized soundtrack fails with size error when active and passes when muted', async () => {
  const { soundtrack } = await import('../src/services/sound.ts');
  const { blank } = await import('../src/core/model.ts');
  const prev = (globalThis as Record<string, unknown>).OfflineAudioContext;
  (globalThis as Record<string, unknown>).OfflineAudioContext = class {
    destination = {};
    createGain() {
      return { gain: { value: 1 }, connect() {} };
    }
  };
  try {
    const project = blank();
    project.music = {
      id: 'm1',
      name: 'huge.wav',
      file: oversizedFile(MAX_AUDIO_BYTES + 1, 'huge.wav', 'audio/wav'),
      volume: 0.5,
    };
    const scene = { duration: 5, clips: [] };
    const signal = new AbortController().signal;
    await assert.rejects(
      () => soundtrack(project, scene, [], signal),
      /Music file is too large \(max 50 MB\)/,
    );
    project.music.volume = 0;
    assert.equal(await soundtrack(project, scene, [], signal), null);
  } finally {
    (globalThis as Record<string, unknown>).OfflineAudioContext = prev;
  }
  const movieSrc = fs.readFileSync(new URL('../src/services/movie.ts', import.meta.url), 'utf8');
  assert.match(movieSrc, /error\.message\.includes\('too large'\)/);
});
