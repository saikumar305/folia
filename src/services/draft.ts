import { blank, type Project } from '../core/model.ts';
import { sampleKeys, type Images, type Clip } from './images.ts';
type MediaRecord = { src: string; clip?: Clip };
type Draft = { project: Project; recovery?: Project; photos?: [string, string, Clip?][] };

const storageKey = 'folia.activeProject';
function readActiveKey() {
  try {
    return localStorage.getItem(storageKey) || 'current';
  } catch {
    return 'current';
  }
}
export const activeKey = readActiveKey();
export function activate(key: string) {
  localStorage.setItem(storageKey, key);
  location.reload();
}
function mediaRange(draftKey: string) {
  const prefix = draftKey + '\0';
  return IDBKeyRange.bound(prefix, prefix + '\uffff');
}
export async function draftNames() {
  const db = await open();
  try {
    return await new Promise<string[]>((resolve, reject) => {
      const tx = db.transaction('drafts', 'readonly');
      const req = tx.objectStore('drafts').getAllKeys();
      req.onsuccess = () =>
        resolve(
          req.result.filter(
            (key): key is string => typeof key === 'string' && key.startsWith('import:'),
          ),
        );
      tx.onabort = () => reject(tx.error ?? req.error);
      tx.onerror = () => reject(req.error ?? tx.error);
    });
  } finally {
    db.close();
  }
}
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('folia', 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('drafts')) db.createObjectStore('drafts');
      if (!db.objectStoreNames.contains('media')) db.createObjectStore('media');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Error('Draft storage is blocked by another tab.'));
  });
}
export async function restore(
  images: Images,
  onMissing?: (count: number) => void,
  onRecovery?: (p: Project) => void,
) {
  const db = await open();
  let recovery: Project | undefined;
  let loaded: { project: Project; photos: [string, string, Clip?][] } | undefined;
  try {
    loaded = await new Promise((resolve, reject) => {
      const tx = db.transaction(['drafts', 'media'], 'readonly');
      const draftReq = tx.objectStore('drafts').get(activeKey);
      let result: { project: Project; photos: [string, string, Clip?][] } | undefined;
      draftReq.onsuccess = () => {
        const draft = draftReq.result as Draft | undefined;
        if (!draft) return;
        recovery = draft.recovery;
        // Support legacy v1 drafts that embedded media arrays inside the draft record.
        if (Array.isArray(draft.photos)) {
          result = { project: draft.project, photos: draft.photos };
          return;
        }
        const prefix = activeKey + '\0';
        const photos: [string, string, Clip?][] = [];
        const cursorReq = tx.objectStore('media').openCursor(mediaRange(activeKey));
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (!cursor) {
            result = { project: draft.project, photos };
            return;
          }
          if (typeof cursor.key === 'string') {
            const media = cursor.value as MediaRecord;
            photos.push([cursor.key.slice(prefix.length), media.src, media.clip]);
          }
          cursor.continue();
        };
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
  if (!loaded) return;
  const decoded = await Promise.allSettled(
    loaded.photos.map(async ([id, url, clip]) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return [id, Object.assign(image, { clip })] as const;
    }),
  );
  for (const item of decoded) {
    if (item.status === 'fulfilled') images.set(item.value[0], item.value[1]);
  }
  const missing = decoded.filter((item) => item.status === 'rejected').length;
  if (missing) onMissing?.(missing);
  if (recovery) onRecovery?.(recovery);
  return loaded.project;
}
export async function save(
  project: Project,
  images: Images,
  newKey?: string,
  clearMedia = false,
  recovery?: Project,
) {
  const db = await open();
  const key = newKey ?? activeKey;
  const prefix = key + '\0';
  const current = new Map<string, MediaRecord>();
  for (const [id, img] of images) {
    if (!sampleKeys.includes(id)) current.set(prefix + id, { src: img.src, clip: img.clip });
  }
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['drafts', 'media'], 'readwrite');
      const drafts = tx.objectStore('drafts');
      const media = tx.objectStore('media');
      // Missing posters are not deletions. Only an explicit clear may remove raw media.
      if (clearMedia) media.delete(mediaRange(key));
      const previous = !newKey && !clearMedia ? drafts.get(key) : undefined;
      const keysReq = media.getAllKeys(mediaRange(key));
      keysReq.onsuccess = () => {
        const existing = new Set(
          keysReq.result.filter((entry): entry is string => typeof entry === 'string'),
        );
        // The first v2 write must migrate even undecodable v1 posters and their video blobs.
        const legacy = previous?.result as Draft | undefined;
        for (const [id, src, clip] of legacy?.photos ?? []) {
          const mediaKey = prefix + id;
          if (!current.has(mediaKey)) current.set(mediaKey, { src, clip });
        }
        for (const [mediaKey, record] of current) {
          if (!existing.has(mediaKey)) media.put(record, mediaKey);
        }
        if (newKey) drafts.add({ project }, key);
        else drafts.put({ project, recovery: clearMedia ? undefined : recovery }, key);
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? Error('Could not save draft.'));
      tx.onerror = () => reject(tx.error ?? Error('Could not save draft.'));
    });
  } finally {
    db.close();
  }
}

/** Never replace the active draft after a failed restore. */
export async function createRecoveryDraft() {
  const key = 'import:Recovery ' + crypto.randomUUID();
  await save(blank(), new Map(), key);
  return key;
}
