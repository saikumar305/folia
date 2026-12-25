export const localFonts = [
  'Caveat',
  'Pacifico',
  'Dancing Script',
  'Permanent Marker',
  'Satisfy',
  'Bebas Neue',
  'Archivo Black',
  'Oswald',
  'Syne',
  'Fredoka',
  'Playfair Display',
  'DM Serif Display',
  'Plus Jakarta Sans',
  'Space Mono',
] as const;
export const fontGroups = {
  Sans: ['Arial', 'bold Arial', 'Plus Jakarta Sans'],
  Display: ['Bebas Neue', 'Archivo Black', 'Oswald', 'Syne', 'Fredoka'],
  Serif: ['italic Georgia', 'Georgia', 'Playfair Display', 'DM Serif Display'],
  Handwritten: ['Caveat', 'Pacifico', 'Dancing Script', 'Permanent Marker', 'Satisfy'],
  Mono: ['monospace', 'Space Mono'],
} as const;
export const fonts = [
  'italic Georgia',
  'Georgia',
  'Arial',
  'bold Arial',
  'monospace',
  ...localFonts,
] as const;
export type Typeface = (typeof fonts)[number];
const fallbacks: Record<keyof typeof fontGroups, string> = {
  Sans: 'sans-serif',
  Display: 'sans-serif',
  Serif: 'serif',
  Handwritten: 'cursive',
  Mono: 'monospace',
};
const fontFallback = Object.fromEntries(
  Object.entries(fontGroups).flatMap(([group, members]) =>
    members.map((f) => [f, fallbacks[group as keyof typeof fontGroups]]),
  ),
) as Record<Typeface, string>;
export function fontSpec(font: Typeface, size: number) {
  const style = font.startsWith('italic ') ? 'italic ' : font.startsWith('bold ') ? 'bold ' : '';
  const family = font.slice(style.length);
  return (
    style + size + 'px ' + (family === 'monospace' ? family : `"${family}", ${fontFallback[font]}`)
  );
}

const cloud =
  'M18 79C-4 78 -4 39 11 34C10 14 26 7 35 14C40 -2 60 -3 66 13C81 6 93 19 90 33C105 43 101 76 84 77C79 88 65 90 58 82C49 94 35 88 32 81Q24 87 18 79Z';
export const boxes = {
  Cloud: { path: cloud, width: 0.73, height: 0.52, center: 0.48 },
  Speech: {
    path: 'M2 18Q2 3 15 3H85Q98 3 98 18V65Q98 80 85 80H39Q31 93 13 98Q21 87 20 80H15Q2 80 2 65Z',
    width: 0.84,
    height: 0.62,
    center: 0.415,
  },
  Thought: {
    path: cloud + 'M26 90a4 4 0 1 1 -8 0a4 4 0 1 1 8 0M14 96a2 2 0 1 1 -4 0a2 2 0 1 1 4 0',
    width: 0.73,
    height: 0.52,
    center: 0.48,
  },
  Chat: {
    path: 'M2 27Q2 3 20 3H80Q98 3 98 27V60Q98 72 93 76Q93 86 99 92Q86 93 79 85H20Q2 85 2 61Z',
    width: 0.79,
    height: 0.6,
    center: 0.44,
  },
  Oval: {
    path: 'M72 77C15 101 -18 48 13 17C36 -6 97 -4 98 42Q98 59 84 70Q85 87 94 97Q79 93 72 77Z',
    width: 0.69,
    height: 0.53,
    center: 0.424,
  },
  Label: { path: 'M2 8H98V92H2Z', width: 0.86, height: 0.68, center: 0.5 },
};
export type BoxStyle = keyof typeof boxes;
export function isBox(value: unknown): value is BoxStyle {
  return typeof value === 'string' && Object.hasOwn(boxes, value);
}
