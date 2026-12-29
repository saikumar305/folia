import { templateSlides, type Template } from './template-parts.ts';

function normalize(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
}
function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
export function templateTerms(t: Template) {
  const photos = t.layers.filter((l) => l.kind === 'photo');
  const photoCount = photos.length + (photos.length === 1 ? ' photo' : ' photos');
  const slideCount = templateSlides(t) + ' slides';
  const parts: string[] = [t.name, t.category, photoCount, slideCount, ...(t.tags ?? [])];
  if (t.gradientEnds?.some(Boolean)) parts.push('gradient');
  for (const l of t.layers) {
    if (l.kind === 'text') {
      parts.push(l.value, l.font);
      if (l.effect && l.effect !== 'Plain') parts.push(l.effect);
      if (l.box) parts.push(l.box.style);
    } else if (l.kind === 'sticker') {
      parts.push(l.design);
    } else {
      if (l.shape) parts.push(l.shape);
      if (l.tear) parts.push(l.tear.edge, 'torn');
    }
  }
  return normalize(parts.join(' '));
}
export function matchesTemplate(terms: string, query: string) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  return words.every((word) => {
    const escaped = escapeRegex(word);
    const tail = /^\d$/.test(word) ? '(?![\\p{N}])' : '';
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}${tail}`, 'u').test(terms);
  });
}
