import { effects } from '../core/text-effects.ts';
import { caption, height, type Layer, type Caption } from '../core/model.ts';
import { drawText } from '../editor/lettering.ts';
import type { Editor } from '../editor/editor.ts';
import { button } from './dom.ts';

function sample(layer: Caption) {
  const canvas = document.createElement('canvas');
  canvas.width = layer.wave ? 360 : 120;
  canvas.height = 84;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width / 2, 42);
  drawText(ctx, layer);
  return canvas;
}
export function wavePreset(panel: HTMLElement, e: Editor, select: (layer: Layer) => void) {
  const b = button(
    'Wavy text',
    undefined,
    () => {
      const layer = caption(
        'Wavy text',
        e.center,
        height(e.project) / 2,
        840,
        236,
        'Fredoka',
        '#24203d',
      );
      layer.wave = 70;
      layer.effect = 'Outline';
      layer.accent = '#fff6dd';
      e.insert(layer);
      select(layer);
      const input = panel.querySelector<HTMLInputElement>('input[aria-label="Caption"]');
      input?.focus({ preventScroll: true });
      input?.select();
    },
    true,
  );
  b.className = 'wave-preset';
  b.append(sample({ ...caption('Wavy text', 0, 0, 330, 77, 'Fredoka', '#27203f'), wave: 70 }));
  panel.append(b);
}

export function effectPicker(panel: HTMLElement, e: Editor, l: Caption) {
  const group = document.createElement('div');
  group.className = 'grid messages effects';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Text effects');
  for (const effect of effects) {
    const b = button(effect, undefined, () =>
      e.change(() => {
        l.effect = effect;
        if (effect !== 'Plain')
          l.accent ??= l.color.toLowerCase() === '#ffffff' ? '#292635' : '#ffffff';
      }),
    );
    b.setAttribute('aria-pressed', String(effect === (l.effect ?? 'Plain')));
    b.prepend(
      sample({
        ...caption('Aa', 0, 0, 108, 64, 'bold Arial', '#302541'),
        effect,
        accent: effect === 'Glow' ? '#ef4482' : '#f7955c',
      }),
    );
    group.append(b);
  }
  panel.append(group);
}
