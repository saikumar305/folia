import { effects } from '../core/text-effects.ts';
import { caption, height, type Layer, type Caption } from '../core/model.ts';
import { drawText } from '../editor/lettering.ts';
import type { Editor } from '../editor/editor.ts';
import { button } from './dom.ts';

function sample(layer: Caption) {
  const canvas = document.createElement('canvas');
  canvas.width = layer.w > 120 ? 360 : 120;
  canvas.height = 84;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width / 2, 42);
  drawText(ctx, layer);
  return canvas;
}
export function textPresets(panel: HTMLElement, e: Editor, select: (layer: Layer) => void) {
  const presets: { layer: Caption; dark?: boolean }[] = [
    {
      layer: {
        ...caption('Wavy text', 0, 0, 840, 236, 'Fredoka', '#24203d'),
        wave: 70,
        spacing: 14,
        effect: 'Outline',
        accent: '#fff6dd',
      },
    },
    {
      layer: {
        ...caption('Hollow text', 0, 0, 840, 180, 'Archivo Black', '#27203f'),
        effect: 'Hollow',
      },
    },
    {
      layer: {
        ...caption('Neon glow', 0, 0, 840, 188, 'Syne', '#fff5fa'),
        effect: 'Glow',
        accent: '#e83878',
      },
      dark: true,
    },
  ];
  for (const { layer: preset, dark } of presets) {
    const b = button(
      preset.value,
      undefined,
      () => {
        const layer = { ...preset, x: e.center, y: height(e.project) / 2 };
        e.insert(layer);
        select(layer);
        const input = panel.querySelector<HTMLTextAreaElement>('textarea[aria-label="Caption"]');
        input?.focus({ preventScroll: true });
        input?.select();
      },
      true,
    );
    b.className = dark ? 'wave-preset is-dark' : 'wave-preset';
    b.append(sample({ ...preset, w: 330, h: 74 }));
    panel.append(b);
  }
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
        if (effect !== 'Plain' && effect !== 'Hollow')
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
