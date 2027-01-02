import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, example, photo } from '../src/core/model.ts';
import { backupProject } from '../src/services/backup.ts';
import { entries, openProject, parseProject } from '../src/services/project-file.ts';
import type { Images, Poster } from '../src/services/images.ts';

test('editable sample and soundtrack round-trip without embedding sample images', async () => {
  const p = example();
  p.music = {
    id: 'song',
    name: 'song.mp3',
    file: new Blob(['music'], { type: 'audio/mpeg' }),
    volume: 0.3,
  };
  const file = new File([backupProject(p, new Map())], 'sample.folia');
  const { project, images } = await openProject(file);
  assert.equal(images.size, 0);
  assert.deepEqual(project.layers, JSON.parse(JSON.stringify(p.layers)));
  assert.equal(await project.music?.file.text(), 'music');
  assert.equal(project.music?.volume, 0.3);
  await assert.rejects(entries(new File([file.slice(0, -1)], 'cut.folia')));
  await assert.rejects(entries(new File([file, 'extra'], 'long.folia')));
});

test('backup includes tray photos and referenced video in order', async () => {
  const p = blank();
  p.layers = [photo('clip', 100, 100, 100, 100)];
  const images: Images = new Map();
  images.set('still', { src: 'data:image/png;base64,YWJj' } as Poster);
  images.set('clip', {
    clip: { file: new Blob(['video'], { type: 'video/webm' }), duration: 1 },
  } as Poster);
  const files = await entries(new File([backupProject(p, images)], 'media.folia'));
  const { assets } = parseProject(await files.get('project.json')!.text());
  assert.deepEqual(
    assets.map((a) => a.id),
    ['still', 'clip'],
  );
  assert.equal(await files.get(assets[0].file)?.text(), 'abc');
  assert.equal(await files.get(assets[1].file)?.text(), 'video');
  assert.throws(() => backupProject(p, new Map()));
});
