import type { Project } from '../core/model.ts';
import { sampleKeys, type Images, type Clip } from './images.ts';
type Draft = { project: Project; photos: [string, string, Clip?][] };

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('folia', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('drafts');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function restore(images: Images) {
  const db = await open();
  const draft = await new Promise<Draft | undefined>((resolve, reject) => {
    const request = db.transaction('drafts').objectStore('drafts').get('current');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    db.close();
  });
  if (!draft) return;
  for (const [id, url, clip] of draft.photos) {
    const image = new Image();
    image.src = url;
    await image.decode();
    images.set(id, Object.assign(image, { clip }));
  }
  return draft.project;
}
export async function save(project: Project, images: Images) {
  const db = await open();
  const photos = [...images]
    .filter(([id]) => !sampleKeys.includes(id))
    .map(([id, img]) => [id, img.src, img.clip]);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('drafts', 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.objectStore('drafts').put({ project, photos }, 'current');
    db.close();
  });
}
