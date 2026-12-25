import { segments } from './wrap.ts';

export const effects = [
  'Plain',
  'Hollow',
  'Bubbly',
  'Outline',
  'Shadow',
  'Glow',
  'Retro',
  'Split',
] as const;
export type TextStyle = {
  effect?: (typeof effects)[number];
  accent?: string;
  wave?: number;
  cycles?: number;
  // Extra space between graphemes in hundredths of an em.
  spacing?: number;
};

// Work in normalized coordinates so a layer crossing a slide seam keeps its phase.
export function waveLayout(
  value: string,
  cycles: number,
  measure: (s: string) => number,
  spacing = 0,
) {
  const letters = Array.from(segments.segment(value), ({ segment }) => ({
    segment,
    width: measure(segment),
  }));
  const width =
    letters.reduce((sum, l) => sum + l.width, 0) + spacing * Math.max(0, letters.length - 1);
  const frequency = Math.min(cycles, Math.max(0.5, (letters.length - 1) / 3));
  let x = 0;
  const glyphs = letters.map((letter) => {
    const center = x + letter.width / 2;
    const phase = (center / (width || 1) - 0.5) * frequency * 2 * Math.PI;
    x += letter.width + spacing;
    return {
      value: letter.segment,
      x: center - width / 2,
      y: letters.length === 1 ? 0 : Math.sin(phase),
      slope: letters.length === 1 ? 0 : Math.cos(phase) * frequency * 2 * Math.PI,
    };
  });
  return { width, glyphs };
}
