import { test } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { blank, photo, caption } from '../src/core/model.ts';
import type { Images, Poster } from '../src/services/images.ts';
import {
  crc32Blob,
  draftFilename,
  entries,
  exportProjectZip,
  openProject,
  parseProject,
} from '../src/services/project-file.ts';

const pngBase64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2Z8AAAAASUVORK5CYII=';
const pngUrl = 'data:image/png;base64,' + pngBase64;
const pngBytes = Buffer.from(pngBase64, 'base64');

test('draft ZIP round-trips through both Folia entries() and JSZip with sample remapping and video bytes', async () => {
  const p = blank();
  p.title = 'Trip / India';
  p.music = { id: 'm1', name: 'song.mp3', file: new Blob(['music']), volume: 0.4 };
  const clipBytes = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 109, 112, 52, 50]);
  p.layers = [
    photo('sample0', 100, 100, 200, 200),
    { ...photo('vid-1', 300, 200, 240, 240), start: 1, end: 4, muted: true },
    { ...caption('Hello', 400, 300, 300, 120), wave: 40, effect: 'Outline', accent: '#112233' },
  ];
  const images: Images = new Map<string, Poster>([
    ['sample0', { src: pngUrl } as Poster],
    ['vid-1', { src: pngUrl, clip: { file: new Blob([clipBytes]), duration: 8 } } as Poster],
    ['unused-img', { src: pngUrl } as Poster],
  ]);

  const { zip, name } = await exportProjectZip(p, images);
  assert.equal(name, 'Trip-India.folia.zip');

  // Verify Folia's direct flat-stored ZIP reader accepts the archive.
  const file = new File([zip], name, { type: 'application/zip' });
  const unpacked = await entries(file);
  const manifestBlob = unpacked.get('project.json');
  assert.ok(manifestBlob);
  const parsed = parseProject(await manifestBlob.text());
  assert.equal(parsed.project.title, 'Trip / India');
  assert.equal(parsed.soundtrack?.name, 'song.mp3');
  assert.equal(await unpacked.get('soundtrack.audio')?.text(), 'music');
  assert.deepEqual(
    parsed.assets.map((a) => a.file),
    ['demo-0.png', 'vid-1.mp4', 'unused-img.png'],
  );
  assert.equal(parsed.project.layers[0].kind, 'photo');
  assert.equal(parsed.project.layers[0].source, 'demo-0');
  assert.deepEqual(new Uint8Array(await unpacked.get('vid-1.mp4')!.arrayBuffer()), clipBytes);
  assert.deepEqual(
    new Uint8Array(await unpacked.get('demo-0.png')!.arrayBuffer()),
    new Uint8Array(pngBytes),
  );

  // Verify standard ZIP tooling (JSZip) reads all entries and CRC-32 checksums cleanly.
  const standard = await JSZip.loadAsync(await zip.arrayBuffer());
  assert.deepEqual(Object.keys(standard.files).sort(), [
    'demo-0.png',
    'project.json',
    'soundtrack.audio',
    'unused-img.png',
    'vid-1.mp4',
  ]);
  assert.deepEqual(await standard.files['vid-1.mp4'].async('uint8array'), clipBytes);
});

test('exportProjectZip rejects drafts referencing missing media and sanitizes filenames', async () => {
  const p = blank();
  p.layers = [photo('missing-id', 100, 100, 200, 200)];
  await assert.rejects(exportProjectZip(p, new Map()), /could not load/i);
  assert.equal(draftFilename('  ...  '), 'folia.folia.zip');
  assert.equal(draftFilename('Summer 2026!'), 'Summer-2026.folia.zip');
});

test('exportProjectZip rejects 65 assets instead of silently dropping an unused tray item', async () => {
  const p = blank();
  const images: Images = new Map<string, Poster>();
  for (let i = 0; i < 64; i++) {
    const id = 'img-' + i;
    p.layers.push(photo(id, 100, 100, 100, 100));
    images.set(id, { src: pngUrl } as Poster);
  }
  images.set('unused-65', { src: pngUrl } as Poster);
  await assert.rejects(exportProjectZip(p, images), /up to 64 media files/i);
});

test('crc32Blob matches across bounded chunks and size preflight rejects before reading oversized clips', async () => {
  const payload = new Blob(['abcdefghijklmnopqrstuvwxyz0123456789']);
  assert.equal(await crc32Blob(payload, 5), await crc32Blob(payload, 1024));
  // Standard IEEE CRC-32 check vector for "123456789".
  assert.equal(await crc32Blob(new Blob(['123456789']), 4), 0xcbf43926);

  let readAttempted = false;
  const oversized = {
    size: 512 * 1024 * 1024 + 1,
    slice() {
      readAttempted = true;
      throw Error('should not slice oversized clip');
    },
    arrayBuffer() {
      readAttempted = true;
      throw Error('should not buffer oversized clip');
    },
  } as unknown as Blob;
  const p = blank();
  p.layers = [photo('huge', 100, 100, 100, 100)];
  const images: Images = new Map<string, Poster>([
    ['huge', { src: pngUrl, clip: { file: oversized, duration: 10 } } as Poster],
  ]);
  await assert.rejects(exportProjectZip(p, images), /512 MB/i);
  assert.equal(readAttempted, false);
});

test('draft backup rejects an undecoded tray item and preserves WebM container', async () => {
  const p = blank();
  await assert.rejects(exportProjectZip(p, new Map(), 1), /could not load/i);
  const bytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]);
  const images: Images = new Map([
    ['clip', { src: pngUrl, clip: { file: new Blob([bytes]), duration: 1 } } as Poster],
  ]);
  const { zip, name } = await exportProjectZip(p, images);
  const files = await entries(new File([zip], name));
  assert.deepEqual(new Uint8Array(await files.get('clip.webm')!.arrayBuffer()), bytes);
});

test('editable backup restores original soundtrack bytes, name, MIME and volume', async () => {
  const p = blank();
  p.music = {
    id: 'local-music',
    name: 'track.m4a',
    volume: 0.25,
    file: new Blob(['audio bytes'], { type: 'audio/mp4' }),
  };
  const { zip, name } = await exportProjectZip(p, new Map());
  const restored = await openProject(new File([zip], name));
  assert.equal(restored.project.music?.id, p.music.id);
  assert.equal(restored.project.music?.name, p.music.name);
  assert.equal(restored.project.music?.volume, p.music.volume);
  assert.equal(restored.project.music?.file.type, p.music.file.type);
  assert.equal(await restored.project.music?.file.text(), 'audio bytes');
});

test('soundtrack export accepts video/mp4, normalizes unknown MIME, truncates long names, and rejects empty files', async () => {
  const p = blank();
  const longName = 'a'.repeat(280) + '.m4a';
  p.music = {
    id: 'm4a-video',
    name: longName,
    volume: 0.5,
    file: new Blob(['audio bytes'], { type: 'video/mp4' }),
  };
  const { zip, name } = await exportProjectZip(p, new Map());
  const restored = await openProject(new File([zip], name));
  assert.equal(restored.project.music?.file.type, 'video/mp4');
  assert.equal(restored.project.music?.name.length, 255);
  assert.equal(restored.project.music?.name, longName.slice(0, 255));

  p.music = {
    id: 'unknown-mime',
    name: 'track.bin',
    volume: 0.5,
    file: new Blob(['audio bytes'], { type: 'application/x-unknown' }),
  };
  const normalized = await exportProjectZip(p, new Map());
  const restoredNormalized = await openProject(new File([normalized.zip], normalized.name));
  assert.equal(restoredNormalized.project.music?.file.type, 'application/octet-stream');

  p.music = {
    id: 'empty-music',
    name: 'empty.mp3',
    volume: 0.5,
    file: new Blob([], { type: 'audio/mpeg' }),
  };
  await assert.rejects(exportProjectZip(p, new Map()), /empty soundtrack/i);
});
