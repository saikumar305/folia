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
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

const wait = (signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal?.aborted) return resolve();
    const timer = setTimeout(done, 100);
    function done() {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    }
    signal?.addEventListener('abort', done, { once: true });
  });

/** Keep bridge messages bounded and report success only after native close succeeds. */
export async function saveNativeDraft(
  destination: DraftDestination,
  zip: Blob,
  name: string,
  pause: (signal?: AbortSignal) => Promise<void> = wait,
  toBase64 = encode,
  signal?: AbortSignal,
) {
  if (signal?.aborted) return false;
  if (!destination.request(name)) throw Error('Another draft save is in progress.');
  let complete = false;
  try {
    while (destination.status() === 'pending') {
      if (signal?.aborted) return false;
      await pause(signal);
    }
    if (signal?.aborted || destination.status() === 'cancelled') return false;
    if (destination.status() !== 'ready') throw Error('Could not open save destination.');
    for (let pos = 0; pos < zip.size; pos += CHUNK_SIZE) {
      if (signal?.aborted) return false;
      const chunk = zip.slice(pos, pos + CHUNK_SIZE);
      if (!destination.append(await toBase64(chunk))) throw Error('Could not write draft ZIP.');
    }
    if (signal?.aborted) return false;
    if (!destination.finish()) throw Error('Could not finish saving draft ZIP.');
    complete = true;
    return true;
  } finally {
    if (!complete) destination.abort();
  }
}
