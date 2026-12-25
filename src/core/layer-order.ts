import type { Layer } from './model.ts';

// Rows are front-to-back. Canvas layers paint back-to-front.
export function reorderLayers(layers: Layer[], layer: Layer, row: number) {
  const from = layers.indexOf(layer);
  if (layer.locked || from < 0 || !Number.isInteger(row) || row < 0 || row >= layers.length)
    return false;
  const to = layers.length - 1 - row;
  if (from === to) return false;
  layers.splice(from, 1);
  layers.splice(to, 0, layer);
  return true;
}
