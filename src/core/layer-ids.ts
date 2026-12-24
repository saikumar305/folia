import { example, type Project } from './model.ts';

export function ensureLayerIds(project: Project) {
  const seen = new Set<string>();
  for (const layer of project.layers) {
    if (!layer.id || seen.has(layer.id)) layer.id = crypto.randomUUID();
    seen.add(layer.id);
  }
}

export function isUntouchedExample(project: Project) {
  return (
    JSON.stringify(project.layers.map(({ id: _id, ...layer }) => layer)) ===
    JSON.stringify(example().layers)
  );
}
