import { example, type Project } from './model.ts';

export function ensureLayerIds(project: Project) {
  const seen = new Set<string>();
  for (const layer of project.layers) {
    if (!layer.id || seen.has(layer.id)) layer.id = crypto.randomUUID();
    seen.add(layer.id);
  }
}

function normalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const entry = (value as Record<string, unknown>)[key];
      if (entry !== undefined) out[key] = normalize(entry);
    }
    return out;
  }
  return value;
}

export function isUntouchedExample(project: Project) {
  const sample = example();
  return (
    project.count === sample.count &&
    project.ratio === sample.ratio &&
    project.background.toLowerCase() === sample.background.toLowerCase() &&
    project.slideColors === undefined &&
    project.gradientEnds === undefined &&
    JSON.stringify(normalize(project.layers.map(({ id: _id, ...layer }) => layer))) ===
      JSON.stringify(normalize(sample.layers))
  );
}
