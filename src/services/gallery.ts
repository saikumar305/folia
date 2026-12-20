/** Available only inside the offline Android package. */
export interface Gallery {
  begin(): void;
  saveJpeg(base64: string, number: number): boolean;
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

// Keep just one encoded image in the native bridge at any time.
export async function saveToGallery(
  gallery: Gallery,
  files: File[],
  onProgress: (saved: number) => void,
  encode = asBase64,
) {
  gallery.begin();
  for (const [index, file] of files.entries()) {
    if (file.type !== 'image/jpeg' || !gallery.saveJpeg(await encode(file), index + 1)) {
      throw new Error('Could not save slide ' + (index + 1));
    }
    onProgress(index + 1);
  }
}
