import type { Template } from './template-parts.ts';

function normalize(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
}
export function templateTerms(t: Template) {
  return normalize(
    [
      t.name,
      t.category,
      ...t.layers.map((l) => (l.kind === 'text' ? l.value : l.kind === 'sticker' ? l.design : '')),
    ].join(' '),
  );
}
export function matchesTemplate(terms: string, query: string) {
  return normalize(query)
    .split(/\s+/)
    .every((word) => terms.includes(word));
}
