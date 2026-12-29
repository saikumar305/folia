import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, photo } from '../src/core/model.ts';
import { entries, parseProject } from '../src/services/project-file.ts';

function buildStoredZip(items: { name: string; data: Uint8Array }[]) {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  for (const item of items) {
    const nameBytes = enc.encode(item.name);
    const header = new Uint8Array(30 + nameBytes.length);
    const view = new DataView(header.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint16(6, 0, true);
    view.setUint16(8, 0, true);
    view.setUint32(18, item.data.byteLength, true);
    view.setUint32(22, item.data.byteLength, true);
    view.setUint16(26, nameBytes.length, true);
    header.set(nameBytes, 30);
    chunks.push(header, item.data);
  }
  // Central-directory header terminates local entry scan in entries().
  const end = new Uint8Array(46);
  new DataView(end.buffer).setUint32(0, 0x02014b50, true);
  chunks.push(end);
  return new File(chunks as BlobPart[], 'legacy-backup.folia.zip', { type: 'application/zip' });
}

test('legacy Folia/1 .folia.zip backup can still be parsed and reopened without JSZip', async () => {
  const project = blank();
  project.title = 'Legacy Backup';
  project.layers = [photo('pic1', 540, 675, 1080, 1350)];
  const manifest = JSON.stringify({
    format: 'Folia/2',
    project,
    assets: [{ id: 'pic1', file: 'pic1.jpg' }],
    soundtrack: {
      id: 'trk1',
      name: 'song.mp3',
      volume: 0.7,
      file: 'soundtrack.audio',
      mime: 'audio/mpeg',
    },
  });
  const enc = new TextEncoder();
  const fakeJpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
  const fakeAudio = new Uint8Array([0x49, 0x44, 0x33, 0x03, 5, 6, 7, 8]);
  const zip = buildStoredZip([
    { name: 'project.json', data: enc.encode(manifest) },
    { name: 'pic1.jpg', data: fakeJpg },
    { name: 'soundtrack.audio', data: fakeAudio },
  ]);

  const files = await entries(zip);
  assert.deepEqual([...files.keys()].sort(), ['pic1.jpg', 'project.json', 'soundtrack.audio']);
  const parsed = parseProject(await files.get('project.json')!.text());
  assert.equal(parsed.project.title, 'Legacy Backup');
  assert.equal(parsed.project.layers.length, 1);
  assert.equal(parsed.assets[0].file, 'pic1.jpg');
  assert.equal(parsed.soundtrack?.file, 'soundtrack.audio');
  assert.deepEqual(new Uint8Array(await files.get('pic1.jpg')!.arrayBuffer()), fakeJpg);
  assert.deepEqual(new Uint8Array(await files.get('soundtrack.audio')!.arrayBuffer()), fakeAudio);
});

test('entries() rejects corrupted or empty legacy backups', async () => {
  await assert.rejects(entries(new File([new Uint8Array(10)], 'tiny.folia.zip')));
  await assert.rejects(entries(new File([new Uint8Array(64)], 'garbage.folia.zip')));
});
