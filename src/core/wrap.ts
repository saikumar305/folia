// Keep manual breaks and split oversized words only at grapheme boundaries.
export const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export function wrapLines(value: string, limit: number, measure: (s: string) => number) {
  const lines: string[] = [];
  for (const paragraph of value.split(/\r?\n/)) {
    let line = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      const next = line ? line + ' ' + word : word;
      if (measure(next) <= limit) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const { segment } of segments.segment(word)) {
        if (line && measure(line + segment) > limit) {
          lines.push(line);
          line = '';
        }
        line += segment;
      }
    }
    lines.push(line);
  }
  return lines;
}
