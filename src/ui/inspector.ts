import { effectPicker } from './text-effects.ts';
import { fontGroups, fontSpec, boxes, isBox, type Typeface } from '../core/typography.ts';
import { shapeControls } from './art-controls.ts';
import { paperControls } from './paper-controls.ts';
import { clipControls } from './video-controls.ts';
import type { Editor } from '../editor/editor.ts';
import { download } from '../services/export.ts';
import { button, toast } from './dom.ts';
import { caption, height, WIDTH } from '../core/model.ts';

function field(title: string, input: HTMLElement) {
  const row = document.createElement('label');
  row.className = 'field';
  row.append(title, input);
  return row;
}
export function color(
  editor: Editor,
  value: string,
  set: (value: string) => void,
  label = 'Color',
) {
  const input = document.createElement('input');
  input.type = 'color';
  input.value = value;
  input.oninput = () => {
    editor.begin();
    set(input.value);
    editor.paint();
  };
  input.onchange = () => editor.commit();
  return field(label, input);
}

export type PhotoTool = 'Crop' | 'Shape' | 'Paper' | 'Size' | 'Layers' | 'Clip';
export function inspector(
  panel: HTMLElement,
  e: Editor,
  replace: () => void,
  tool: PhotoTool,
  choose: (tool: PhotoTool) => void,
) {
  const l = e.selected;
  if (!l) return;
  function slider(name: string, value: number, min: number, max: number, set: (v: number) => void) {
    const input = document.createElement('input');
    input.type = 'range';
    input.setAttribute('aria-label', name);
    input.min = String(min);
    input.max = String(max);
    input.value = String(value);
    const output = document.createElement('output');
    output.textContent = input.value;
    const label = field(name, input);
    label.append(output);
    input.oninput = () => {
      e.begin();
      set(+input.value);
      output.textContent = input.value;
      e.paint();
    };
    input.onchange = () => e.commit();
    panel.append(label);
  }
  const toggles = document.createElement('div');
  toggles.className = 'layer-toggles';
  const flipH = button('Flip H', 'FlipHorizontal2', () =>
    e.change(() => {
      if (l.flipX) delete l.flipX;
      else l.flipX = true;
    }),
  );
  flipH.setAttribute('aria-pressed', String(Boolean(l.flipX)));
  flipH.disabled = Boolean(l.locked);
  const flipV = button('Flip V', 'FlipVertical2', () =>
    e.change(() => {
      if (l.flipY) delete l.flipY;
      else l.flipY = true;
    }),
  );
  flipV.setAttribute('aria-pressed', String(Boolean(l.flipY)));
  flipV.disabled = Boolean(l.locked);
  const lock = button(l.locked ? 'Unlock' : 'Lock', l.locked ? 'Unlock' : 'Lock', () =>
    e.change(() => {
      if (l.locked) delete l.locked;
      else l.locked = true;
    }),
  );
  lock.setAttribute('aria-pressed', String(Boolean(l.locked)));
  const hide = button(l.hidden ? 'Show' : 'Hide', l.hidden ? 'Eye' : 'EyeOff', () =>
    e.change(() => {
      if (l.hidden) delete l.hidden;
      else l.hidden = true;
    }),
  );
  hide.setAttribute('aria-pressed', String(Boolean(l.hidden)));
  toggles.append(flipH, flipV, lock, hide);
  const arrangement = () => {
    panel.append(toggles);
    slider('Opacity %', Math.round((l.opacity ?? 1) * 100), 0, 100, (v) => {
      if (v >= 100) delete l.opacity;
      else l.opacity = v / 100;
    });
  };

  if (l.locked) {
    panel.append(toggles);
    panel.append(button('Duplicate layer', 'Copy', () => e.layerAction('duplicate')));
    return;
  }
  if (l.kind === 'text') {
    const input = document.createElement('textarea');
    input.value = l.value;
    input.maxLength = 100;
    input.setAttribute('aria-label', 'Caption');
    input.oninput = () => {
      e.begin();
      l.value = input.value;
      e.paint();
    };
    input.onchange = () => e.commit();
    const fonts = document.createElement('select');
    for (const [category, members] of Object.entries(fontGroups)) {
      const group = document.createElement('optgroup');
      group.label = category;
      for (const f of members) {
        const option = new Option(f, f, false, l.font === f);
        option.style.font = fontSpec(f, 17);
        group.append(option);
      }
      fonts.append(group);
    }
    fonts.style.font = fontSpec(l.font, 17);
    fonts.onchange = () => e.change(() => (l.font = fonts.value as Typeface));
    const alignRow = document.createElement('div');
    alignRow.className = 'field';
    const alignLabel = document.createElement('span');
    alignLabel.textContent = 'Align';
    const alignGroup = document.createElement('div');
    alignGroup.className = 'align-group';
    alignGroup.setAttribute('role', 'group');
    alignGroup.setAttribute('aria-label', 'Text alignment');
    const currentAlign = l.align ?? 'center';
    for (const [value, label, icon] of [
      ['left', 'Left', 'AlignLeft'],
      ['center', 'Center', 'AlignCenter'],
      ['right', 'Right', 'AlignRight'],
    ] as const) {
      const b = button(
        label,
        icon,
        () =>
          e.change(() => {
            if (value === 'center') delete l.align;
            else l.align = value;
          }),
        true,
      );
      b.setAttribute('aria-pressed', String(currentAlign === value));
      alignGroup.append(b);
    }
    alignRow.append(alignLabel, alignGroup);
    panel.append(input, field('Typeface', fonts), alignRow);
    slider('Letter spacing', l.spacing ?? 0, 0, 60, (v) => {
      if (v) l.spacing = v;
      else delete l.spacing;
    });
    slider('Wave height', l.wave ?? 0, 0, 100, (v) => {
      if (v) l.wave = v;
      else delete l.wave;
    });
    if (l.wave) slider('Waves', l.cycles ?? 1, 1, 4, (v) => (l.cycles = v));
    effectPicker(panel, e, l);
    panel.append(
      color(
        e,
        l.color,
        (v) => (l.color = v),
        l.effect === 'Hollow' ? 'Outline color' : l.box ? 'Text color' : 'Color',
      ),
    );
    if (l.effect && l.effect !== 'Plain' && l.effect !== 'Hollow')
      panel.append(color(e, l.accent ?? '#ffffff', (v) => (l.accent = v), 'Effect color'));
    const box = l.box;
    if (box) {
      const styles = document.createElement('select');
      styles.setAttribute('aria-label', 'Bubble');
      for (const name of Object.keys(boxes))
        styles.add(new Option(name, name, false, box.style === name));
      styles.onchange = () => {
        const style = styles.value;
        if (isBox(style)) e.change(() => (box.style = style));
      };
      panel.append(
        field('Bubble', styles),
        color(e, box.fill, (v) => (box.fill = v), 'Fill color'),
      );
    }
    arrangement();
  } else if (l.kind === 'sticker') {
    if (l.motion) {
      const motion = l.motion;
      const note = document.createElement('p');
      note.textContent = motion + ' · Animated slides export as MP4.';
      panel.append(note);
      if (!window.FoliaGallery)
        panel.append(
          button('Save sticker GIF', 'Download', async () => {
            try {
              const { stickerGif } = await import('../services/sticker-gif.ts');
              download(stickerGif(motion, l.color), motion + '.gif');
            } catch {
              toast('Could not create the GIF. Try again.');
            }
          }),
        );
    }
    if (l.design === 'Bubble')
      panel.append(
        button('Add text', undefined, () => {
          const { x, y, w, h, angle, color: fill } = l;
          const brightness = [1, 3, 5].map((start) => parseInt(fill.slice(start, start + 2), 16));
          const ink =
            brightness[0] * 0.299 + brightness[1] * 0.587 + brightness[2] * 0.114 > 150
              ? '#292635'
              : '#ffffff';
          const message = caption('Your text', x, y, w, h, 'Fredoka', ink);
          message.angle = angle;
          message.box = { style: 'Speech', fill };
          e.change(() => {
            const index = e.project.layers.indexOf(l);
            if (index < 0) return;
            e.project.layers[index] = message;
            e.selected = message;
          });
          panel.querySelector('textarea')?.select();
        }),
      );
    panel.append(color(e, l.color, (v) => (l.color = v)));
    arrangement();
  } else {
    const empty = !l.source;
    const clip = empty ? undefined : e.images.get(l.source)?.clip;
    const tools: PhotoTool[] = empty
      ? ['Shape', 'Paper', 'Size', 'Layers']
      : ['Crop', 'Shape', 'Paper', 'Size', 'Layers'];
    if (clip) tools.unshift('Clip');
    if ((!clip && tool === 'Clip') || (empty && tool === 'Crop')) tool = empty ? 'Size' : 'Crop';
    panel.append(
      button(empty ? 'Add media' : 'Replace media', empty ? 'CirclePlus' : 'Replace', replace),
    );
    const bar = document.createElement('div');
    bar.className = 'photo-tools';
    for (const name of tools) {
      const tab = button(name, undefined, () => choose(name));
      tab.setAttribute('aria-pressed', String(name === tool));
      bar.append(tab);
    }
    panel.append(bar);
    if (tool === 'Layers') arrangement();
    if (tool === 'Clip' && clip) return clipControls(panel, e, l, clip);
    if (tool === 'Paper') {
      paperControls(panel, e, l);
      const tear = l.tear;
      if (tear) {
        slider('Tear depth', tear.depth, 1, 100, (v) => (tear.depth = v));
        panel.append(
          color(e, l.borderColor ?? '#ffffff', (v) => (l.borderColor = v), 'Paper color'),
        );
      }
      if (l.shape) {
        const hint = document.createElement('small');
        hint.textContent = `Combined with ${l.shape} shape. Edit in Shape tab.`;
        panel.append(hint);
      }
      return;
    }
    if (tool === 'Shape') {
      shapeControls(panel, e, l);
      if (l.tear) {
        const hint = document.createElement('small');
        hint.textContent = `Combined with ${l.tear.edge} torn paper. Edit in Paper tab.`;
        panel.append(hint);
      }
      slider('Border', l.border, 0, 90, (v) => (l.border = v));
      if (l.border > 0 || l.tear)
        panel.append(
          color(
            e,
            l.borderColor ?? '#ffffff',
            (v) => (l.borderColor = v),
            l.tear ? 'Paper color' : 'Border color',
          ),
        );
      slider('Shadow', l.shadow ?? 0, 0, 100, (v) => {
        if (v <= 0) delete l.shadow;
        else l.shadow = v;
      });
      return;
    }
    if (tool === 'Crop') {
      slider('Crop %', l.zoom * 100, 100, 400, (v) => (l.zoom = v / 100));
      slider('Focus X', l.focusX * 100, 0, 100, (v) => (l.focusX = v / 100));
      slider('Focus Y', l.focusY * 100, 0, 100, (v) => (l.focusY = v / 100));
      return;
    }
  }
  if (l.kind !== 'photo' || tool === 'Size') {
    slider('Width', l.w, 30, Math.max(l.w, WIDTH * e.project.count), (v) => (l.w = v));
    slider('Height', l.h, 20, Math.max(l.h, height(e.project) * 2), (v) => (l.h = v));
    slider('Angle', l.angle, -180, 180, (v) => (l.angle = v));
    slider('X', l.x, 0, e.project.count * WIDTH, (v) => (l.x = v));
    slider('Y', l.y, 0, height(e.project), (v) => (l.y = v));
    if (l.kind === 'photo') return;
  }
  panel.append(
    button('Center on slide', 'AlignCenter', () => e.layerAction('center')),
    button('Bring to front', 'BringToFront', () => e.layerAction('front')),
    button('Send to back', 'SendToBack', () => e.layerAction('back')),
    button('Duplicate layer', 'Copy', () => e.layerAction('duplicate')),
    button('Delete layer', 'Trash2', () => e.layerAction('remove')),
  );
}
