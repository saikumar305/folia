/** Available only inside the offline Android package. */
export interface Gallery {
  begin(): void;
  saveJpeg(base64: string, number: number): boolean;
  startVideo?(number: number): boolean;
  appendVideo?(chunk: string): boolean;
  finishVideo?(publish: boolean): boolean;
  share(): void;
}

declare global {
  interface Window {
    FoliaGallery?: Gallery;
    foliaBack?: () => boolean;
  }
}

function asBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.readAsDataURL(file);
  });
}

// Bound message sizes on the WebView bridge independently of the video length.
export const CHUNK_SIZE = 384 * 1024;
async function saveVideo(gallery: Gallery, file: File, slide: number, encode: typeof asBase64) {
  if (!gallery.appendVideo || !gallery.finishVideo || !gallery.startVideo?.(slide)) return false;
  let complete = false;
  try {
    for (let pos = 0; pos < file.size; pos += CHUNK_SIZE) {
      const chunk = new File([file.slice(pos, pos + CHUNK_SIZE)], file.name, { type: file.type });
      if (!gallery.appendVideo(await encode(chunk))) return false;
    }
    complete = true;
  } finally {
    if (!complete) gallery.finishVideo(false);
  }
  return gallery.finishVideo(true);
}
export async function saveToGallery(
  gallery: Gallery,
  files: File[],
  onProgress: (saved: number) => void,
  encode = asBase64,
) {
  gallery.begin();
  for (const [index, file] of files.entries()) {
    const ok =
      file.type === 'video/mp4'
        ? await saveVideo(gallery, file, index + 1, encode)
        : file.type === 'image/jpeg' && gallery.saveJpeg(await encode(file), index + 1);
    if (!ok) {
      throw new Error('Could not save slide ' + (index + 1));
    }
    onProgress(index + 1);
  }
}

/** Render and publish one slide at a time; resume from the first unsaved index. */
export async function saveRenderedSlides(
  gallery: Gallery,
  count: number,
  start: number,
  render: (index: number) => Promise<File>,
  onProgress: (saved: number) => void,
  signal: AbortSignal,
  encode = asBase64,
) {
  if (start === 0) gallery.begin();
  for (let i = start; i < count; i++) {
    signal.throwIfAborted();
    const file = await render(i);
    signal.throwIfAborted();
    const ok =
      file.type === 'video/mp4'
        ? await saveVideo(gallery, file, i + 1, encode)
        : file.type === 'image/jpeg' && gallery.saveJpeg(await encode(file), i + 1);
    if (!ok) throw Error('Could not save slide ' + (i + 1));
    onProgress(i + 1);
  }
}
