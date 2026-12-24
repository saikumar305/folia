import { CHUNK_SIZE } from './gallery.ts';

export interface DraftDestination {
  request(name: string): boolean;
  status(): string;
  append(encoded: string): boolean;
  finish(): boolean;
  abort(): void;
}

declare global {
  interface Window {
    FoliaDraft?: DraftDestination;
  }
}

async function encode(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 100));

/** Keep bridge messages bounded and report success only after native close succeeds. */
export async function saveNativeDraft(
  destination: DraftDestination,
  zip: Blob,
  name: string,
  pause = wait,
  toBase64 = encode,
) {
  if (!destination.request(name)) throw Error('Another draft save is in progress.');
  let complete = false;
  try {
    while (destination.status() === 'pending') await pause();
    if (destination.status() === 'cancelled') return false;
    if (destination.status() !== 'ready') throw Error('Could not open save destination.');
    for (let pos = 0; pos < zip.size; pos += CHUNK_SIZE) {
      const chunk = zip.slice(pos, pos + CHUNK_SIZE);
      if (!destination.append(await toBase64(chunk))) throw Error('Could not write draft ZIP.');
    }
    if (!destination.finish()) throw Error('Could not finish saving draft ZIP.');
    complete = true;
    return true;
  } finally {
    if (!complete) destination.abort();
  }
}
