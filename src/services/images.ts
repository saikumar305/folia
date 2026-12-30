export type Clip = { file: Blob; duration: number };
export type Poster = HTMLImageElement & { clip?: Clip };
export type Images = Map<string, Poster>;
export const sampleKeys = Array.from({ length: 6 }, (_, i) => 'sample' + i);
export function canvas(width: number, height: number) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}
async function load(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
export async function samples(): Promise<Images> {
  const sheet = await load('./coast.webp');
  const result: Images = new Map();
  for (const [i, key] of sampleKeys.entries()) {
    const tile = canvas(500, 500);
    tile
      .getContext('2d')!
      .drawImage(sheet, (i % 3) * 512 + 6, Math.floor(i / 3) * 512 + 6, 500, 500, 0, 0, 500, 500);
    result.set(key, await load(tile.toDataURL()));
  }
  return result;
}
export const MAX_IMAGE_BYTES = 50 * 1024 * 1024;
export async function importImage(file: File) {
  if (file.size > MAX_IMAGE_BYTES) throw Error('Image is too large (max 50 MB).');
  const url = URL.createObjectURL(file);
  try {
    const image = await load(url);
    // Bound memory for high-resolution phone cameras while keeping transparent pixels.
    const scale = Math.min(1, 2560 / Math.max(image.width, image.height));
    const surface = canvas(
      Math.max(1, Math.round(image.width * scale)),
      Math.max(1, Math.round(image.height * scale)),
    );
    surface.getContext('2d')!.drawImage(image, 0, 0, surface.width, surface.height);
    return await load(surface.toDataURL('image/webp', 0.96));
  } finally {
    URL.revokeObjectURL(url);
  }
}
