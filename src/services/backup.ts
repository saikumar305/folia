import type { Project } from '../core/model.ts';
import { sampleKeys, type Images } from './images.ts';
import { parseProject } from './project-file.ts';

// Keep large clips as Blob slices. The header contains the manifest and byte
// lengths in the same order as the appended media, with audio last.
export function backupProject({ music, ...project }: Project, images: Images) {
  const parts: Blob[] = [];
  const assets = [];
  for (const [id, image] of images) {
    if (sampleKeys.includes(id)) continue;
    let data = image.clip?.file;
    let ext =
      data?.type === 'video/webm' ? 'webm' : data?.type === 'video/quicktime' ? 'mov' : 'mp4';
    if (!data) {
      const match = /^data:image\/(webp|png|jpeg);base64,(.+)$/.exec(image.src);
      if (!match) throw Error('Could not read a photo for backup.');
      ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const decoded = atob(match[2]);
      const bytes = new Uint8Array(decoded.length);
      for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
      data = new Blob([bytes]);
    }
    parts.push(data);
    assets.push({ id, file: 'media' + parts.length + '.' + ext });
  }
  const soundtrack = music && { ...music, file: 'soundtrack.audio', mime: music.file.type };
  if (music) parts.push(music.file);
  const manifest = JSON.stringify({
    format: music ? 'Folia/2' : 'Folia/1',
    project,
    assets,
    soundtrack,
  });
  parseProject(manifest);
  const header = new Blob([JSON.stringify([manifest, parts.map((p) => p.size)])]);
  const prefix = new Uint8Array([70, 79, 76, 49, 0, 0, 0, 0]);
  new DataView(prefix.buffer).setUint32(4, header.size);
  const file = new Blob([prefix, header, ...parts], { type: 'application/octet-stream' });
  if (
    header.size > 256 * 1024 ||
    new Blob([manifest]).size > 128 * 1024 ||
    parts.some((p) => !p.size) ||
    file.size > 512 * 1024 * 1024
  )
    throw Error('Backup exceeds project limits. Reduce media or layers and retry.');
  return file;
}
