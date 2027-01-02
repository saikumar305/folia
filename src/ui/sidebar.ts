import { layerGrip } from './layer-drag.ts';
import { textPresets } from './text-effects.ts';
import { messages } from './messages.ts';
import { stickerPicker } from './art-controls.ts';
import { projectButtons } from './projects.ts';
import { musicControls } from './video-controls.ts';
import { button, get, toast, type Icon } from './dom.ts';
import { color, inspector, type PhotoTool } from './inspector.ts';
import { imports } from './imports.ts';
import { sampleKeys } from '../services/images.ts';
import { solids, gradients } from '../core/palettes.ts';
import { slideColor, setSlideColor, setAllColors } from '../core/backgrounds.ts';
import { blank, caption, height, example, isEmptySlot, type Layer } from '../core/model.ts';
import { fontSpec, type Typeface } from '../core/typography.ts';
import { slideAt } from '../core/slide-order.ts';
import { templates } from '../core/templates.ts';
import { openBrandKits, openPrivacy, openTemplates } from './dialogs.ts';
import { applySlideGrid, gridPresets, layouts, postcards } from '../core/layouts.ts';
import type { Editor } from '../editor/editor.ts';

const tabs = {
  Media: 'Image',
  Layouts: 'LayoutGrid',
  Text: 'Type',
  Stickers: 'Sticker',
  Background: 'Palette',
  Layers: 'Layers',
} as const;
type Tab = keyof typeof tabs | 'Edit';
const mobile = matchMedia('(max-width: 760px)');
const panel = get('panel');
function note(text: string) {
  const p = document.createElement('p');
  p.textContent = text;
  panel.append(p);
}
function grid() {
  const group = document.createElement('div');
  group.className = 'grid';
  panel.append(group);
  return group;
}
export function sidebar(e: Editor, goToSlide: (index: number) => void) {
  let active: Tab | undefined = mobile.matches ? undefined : 'Media';
  const nav = get('tools');
  const toolbar = get('context');
  let targetSlide = 0;
  let gridGap = 12;
  let gridPadding = 0;
  const expand = get('expand-panel');
  function setExpanded(value: boolean) {
    document.body.classList.toggle('expanded', value);
    expand.setAttribute('aria-expanded', String(value));
    expand.setAttribute('aria-label', value ? 'Collapse panel' : 'Expand panel');
  }
  expand.onclick = () => setExpanded(!document.body.classList.contains('expanded'));
  mobile.addEventListener('change', () => {
    setExpanded(false);
    e.refresh();
  });
  function show(tab?: Tab) {
    if (tab === 'Background' || tab === 'Layouts')
      targetSlide = slideAt(e.project, e.selected?.x ?? e.center);
    active = tab;
    const keepEmptySlot =
      tab === 'Media' && e.selected && isEmptySlot(e.selected) && !e.selected.locked;
    if (tab !== 'Edit' && !keepEmptySlot) e.selected = undefined;
    e.refresh();
  }
  for (const [label, icon] of Object.entries(tabs)) {
    const tab = label as Tab;
    const b = button(label, icon as Icon, () => show(active === tab ? undefined : tab));
    b.dataset.tab = label;
    nav.append(b);
  }
  get('close').onclick = () => show();
  function select(layer: Layer) {
    e.selected = layer;
    e.pan = false;
    active = 'Edit';
    e.refresh();
  }
  const crop = button('Crop', undefined, () => {
    e.cropping = e.cropping || e.selected?.kind !== 'photo' ? undefined : e.selected;
    e.refresh();
    if (e.cropping) toast('Drag to reframe · Pinch to zoom');
  });
  toolbar.append(
    button('Edit', 'SlidersHorizontal', () => show('Edit')),
    crop,
    button('Duplicate', 'Copy', () => e.layerAction('duplicate'), true),
    button('Delete', 'Trash2', () => e.layerAction('remove'), true),
    button('Deselect', 'X', () => show(mobile.matches ? undefined : 'Media'), true),
  );
  const { pick, userIds } = imports(e, () => {
    if (mobile.matches) active = undefined;
    e.refresh();
  });

  function photos() {
    const add = button('Add photos & videos', 'Plus', () => pick());
    add.className = 'primary add';
    panel.append(add);

    const own = userIds();
    const title = document.createElement('h3');
    title.textContent = own.length ? 'Your media' : 'Sample photos';
    panel.append(title);
    const group = grid();
    const selectedEmpty =
      e.selected && isEmptySlot(e.selected) && !e.selected.locked ? e.selected : undefined;
    for (const [index, key] of (own.length ? own : sampleKeys).entries()) {
      const b = button(
        'Add media ' + (index + 1),
        undefined,
        () => {
          if (selectedEmpty) {
            e.fillSlot(selectedEmpty, key);
            e.selected = undefined;
          } else e.addPhoto(key);
          if (mobile.matches) active = undefined;
          e.refresh();
        },
        true,
      );
      b.className = 'thumb';
      const poster = e.images.get(key)!;
      b.append(poster.cloneNode());
      if (poster.clip) {
        const tag = document.createElement('span');
        tag.textContent = '▶ ' + poster.clip.duration.toFixed(1) + 's';
        b.append(tag);
      }
      group.append(b);
    }
    note(
      selectedEmpty
        ? 'Tap a file to fill the selected empty slot.'
        : own.length
          ? 'Tap a file to add it. Use Layouts to arrange your tray.'
          : 'Try the sample or add your photos and videos.',
    );
    musicControls(panel, e);
    projectButtons(panel, e);
    const start = button('Start blank', 'FilePlus2', () => {
      e.change(() => {
        e.project = blank();
        e.selected = undefined;
        e.zoom = 1;
      });
      if (mobile.matches) show();
    });
    start.className = 'outline';
    panel.append(start);
    panel.append(
      button('Load sample', 'Images', () =>
        e.change(() => {
          e.project = example();
          e.selected = undefined;
        }),
      ),
    );
    panel.append(
      button('Clear local project', 'Trash2', () => {
        if (!confirm('Clear the media and edits in this project only?')) return;
        e.clearProject();
      }),
    );
    const privacy = document.createElement('small');
    privacy.append(button('Privacy policy', 'LockKeyhole', openPrivacy));
    panel.append(privacy);
  }
  function presets() {
    const ids = userIds().length ? userIds() : sampleKeys;
    const browse = button('Template gallery · ' + templates.length, 'Images', () =>
      openTemplates(e, ids, () => {
        if (mobile.matches) show();
        get('viewport').scrollLeft = 0;
      }),
    );
    browse.className = 'primary add';
    panel.append(browse);
    note(
      'Pick a grid for one slide or a classic layout for your tray. Empty cells show a + button.',
    );
    targetSlide = Math.max(0, Math.min(targetSlide, e.project.count - 1));
    heading('Slide grids');
    const slideRow = document.createElement('div');
    slideRow.className = 'slide-picker';
    for (let i = 0; i < e.project.count; i++) {
      const item = button('Slide ' + (i + 1), undefined, () => {
        targetSlide = i;
        goToSlide(i);
        e.refresh();
      });
      item.setAttribute('aria-pressed', String(i === targetSlide));
      slideRow.append(item);
    }
    panel.append(slideRow);
    slideRow.scrollLeft =
      (slideRow.children[targetSlide] as HTMLElement).offsetLeft - slideRow.clientWidth / 2 + 45;
    const previews: {
      el: HTMLDivElement;
      cells: readonly (readonly [number, number, number, number])[];
    }[] = [];
    const paintPreviews = () => {
      const gapPct = gridGap > 0 ? Math.max(5.5, (gridGap / 60) * 14) : 0;
      const padPct = gridPadding > 0 ? Math.max(4, (gridPadding / 80) * 14) : 0;
      const inner = 100 - 2 * padPct;
      for (const { el, cells } of previews) {
        const spans = el.children;
        cells.forEach(([rx, ry, rw, rh], idx) => {
          const span = spans[idx] as HTMLElement;
          const x0 = padPct + rx * inner + (rx > 1e-6 ? gapPct / 2 : 0);
          const x1 = padPct + (rx + rw) * inner - (rx + rw < 1 - 1e-6 ? gapPct / 2 : 0);
          const y0 = padPct + ry * inner + (ry > 1e-6 ? gapPct / 2 : 0);
          const y1 = padPct + (ry + rh) * inner - (ry + rh < 1 - 1e-6 ? gapPct / 2 : 0);
          Object.assign(span.style, {
            left: x0 + '%',
            top: y0 + '%',
            width: Math.max(4, x1 - x0) + '%',
            height: Math.max(4, y1 - y0) + '%',
          });
        });
      }
    };
    const gridChoices = grid();
    gridChoices.classList.add('grid-options');
    for (const preset of gridPresets) {
      const item = button(preset.label, undefined, () => {
        let message = '';
        e.change(() => {
          const result = applySlideGrid(e.project, targetSlide, preset.id, gridGap, gridPadding);
          e.selected = undefined;
          if (result.trimmed)
            message = 'Placed ' + preset.cells.length + ' cells. Undo restores extra photos.';
          else if (result.empty)
            message =
              result.empty +
              (result.empty === 1 ? ' empty slot' : ' empty slots') +
              ' ready. Tap + to add photo or video.';
        });
        goToSlide(targetSlide);
        if (message) toast(message);
        if (mobile.matches) show();
      });
      item.setAttribute('aria-label', preset.label + ' grid for slide ' + (targetSlide + 1));
      const preview = document.createElement('div');
      preview.className = 'grid-preview';
      for (let i = 0; i < preset.cells.length; i++) preview.append(document.createElement('span'));
      previews.push({ el: preview, cells: preset.cells });
      item.prepend(preview);
      gridChoices.append(item);
    }
    paintPreviews();
    const spacingField = (label: string, value: number, max: number, set: (v: number) => void) => {
      const row = document.createElement('label');
      row.className = 'field';
      const input = document.createElement('input');
      input.type = 'range';
      input.setAttribute('aria-label', label);
      input.min = '0';
      input.max = String(max);
      input.value = String(value);
      const output = document.createElement('output');
      output.textContent = value + 'px';
      input.oninput = () => {
        const next = Number(input.value);
        set(next);
        output.textContent = next + 'px';
        paintPreviews();
      };
      row.append(label, input, output);
      panel.append(row);
    };
    spacingField('Grid gap', gridGap, 60, (v) => (gridGap = v));
    spacingField('Grid margin', gridPadding, 80, (v) => (gridPadding = v));
    heading('Classic layouts');
    const postcard = button('Postcards · 6 items', 'Images', () => {
      e.change(() => {
        postcards(e.project, ids);
        e.selected = undefined;
        e.zoom = 1;
      });
      if (mobile.matches) show();
    });
    postcard.disabled = ids.length < 6;
    panel.append(postcard);
    const choices = grid();
    choices.classList.add('layout-options');
    for (const [index, name] of layouts.entries()) {
      const item = button(name, undefined, () => {
        e.apply(ids, name);
        if (mobile.matches) show();
      });
      const preview = document.createElement('div');
      preview.className = 'preset preset-' + index;
      for (let i = 0; i < [1, 2, 3, 1][index]; i++) preview.append(document.createElement('span'));
      item.prepend(preview);
      choices.append(item);
    }
    note(
      'Postcards uses the first six items. Panorama spans the first item across the current slides.',
    );
  }
  function heading(title: string) {
    const h = document.createElement('h3');
    h.textContent = title;
    panel.append(h);
  }
  function text() {
    panel.append(button('Brand kits', 'Palette', () => openBrandKits(e)));
    heading('Starter styles');
    const group = grid();
    group.classList.add('typefaces');
    const starters: { value: string; font: Typeface; preview: number; h: number }[] = [
      { value: 'Heading', font: 'DM Serif Display', preview: 26, h: 180 },
      { value: 'Subtitle', font: 'Archivo Black', preview: 19, h: 96 },
      { value: 'Caption', font: 'Plus Jakarta Sans', preview: 16, h: 90 },
    ];
    for (const { value, font, preview, h } of starters) {
      const b = button(value, undefined, () => {
        const layer = caption(value, e.center, height(e.project) / 2, 800, h, font, '#25242a');
        e.insert(layer);
        select(layer);
        panel.querySelector<HTMLTextAreaElement>('textarea[aria-label="Caption"]')?.select();
      });
      b.style.font = fontSpec(font, preview);
      group.append(b);
    }
    heading('Styled text');
    textPresets(panel, e, select);
    heading('Font pairings');
    const pairings: {
      head: string;
      headFont: Typeface;
      headH: number;
      sub: string;
      subFont: Typeface;
      subH: number;
      subSpacing?: number;
      gap: number;
    }[] = [
      {
        head: 'The Weekend Edit',
        headFont: 'DM Serif Display',
        headH: 150,
        sub: 'ISSUE 04 · NOTES',
        subFont: 'Space Mono',
        subH: 48,
        subSpacing: 14,
        gap: 92,
      },
      {
        head: 'BIG NEWS',
        headFont: 'Archivo Black',
        headH: 165,
        sub: 'Three quick takeaways',
        subFont: 'Plus Jakarta Sans',
        subH: 64,
        gap: 98,
      },
      {
        head: 'Golden Hour',
        headFont: 'Satisfy',
        headH: 185,
        sub: 'SUMMER ARCHIVE',
        subFont: 'Oswald',
        subH: 56,
        subSpacing: 14,
        gap: 102,
      },
    ];
    for (const pair of pairings) {
      const label = `${pair.headFont} + ${pair.subFont}`;
      const b = button(
        label,
        undefined,
        () => {
          let head: Layer | undefined;
          e.change(() => {
            const y = height(e.project) / 2;
            const title = caption(
              pair.head,
              e.center,
              y - pair.gap,
              860,
              pair.headH,
              pair.headFont,
              '#25242a',
            );
            const subtitle = caption(
              pair.sub,
              e.center,
              y + pair.gap,
              760,
              pair.subH,
              pair.subFont,
              '#52505d',
            );
            if (pair.subSpacing) subtitle.spacing = pair.subSpacing;
            e.project.layers.push(title, subtitle);
            e.selected = title;
            e.pan = false;
            head = title;
          });
          if (head) select(head);
        },
        true,
      );
      b.className = 'font-pairing';
      const top = document.createElement('strong');
      top.textContent = pair.head;
      top.style.font = fontSpec(pair.headFont, 21);
      const bottom = document.createElement('span');
      bottom.textContent = label.toUpperCase();
      bottom.style.font = fontSpec(pair.subFont, 11);
      b.append(top, bottom);
      panel.append(b);
    }
    messages(panel, e, select);
  }
  function background() {
    panel.append(button('Brand kits', 'Palette', () => openBrandKits(e)));
    const p = e.project;
    targetSlide = Math.max(0, Math.min(targetSlide, p.count - 1));
    const row = document.createElement('div');
    row.className = 'slide-picker';
    for (let i = 0; i < p.count; i++) {
      const item = button('Slide ' + (i + 1), undefined, () => {
        targetSlide = i;
        goToSlide(i);
        e.refresh();
      });
      const dot = document.createElement('span');
      const end = p.gradientEnds?.[i];
      dot.style.background = end
        ? 'linear-gradient(' + slideColor(p, i) + ',' + end + ')'
        : slideColor(p, i);
      item.prepend(dot);
      item.setAttribute('aria-pressed', String(i === targetSlide));
      row.append(item);
    }
    panel.append(row);
    row.scrollLeft =
      (row.children[targetSlide] as HTMLElement).offsetLeft - row.clientWidth / 2 + 45;
    const base = slideColor(p, targetSlide);
    const end = p.gradientEnds?.[targetSlide] ?? null;
    panel.append(
      color(
        e,
        base,
        (v) => setSlideColor(p, targetSlide, v, p.gradientEnds?.[targetSlide] ?? null),
        end ? 'Top color' : 'Slide ' + (targetSlide + 1) + ' color',
      ),
    );
    if (end)
      panel.append(
        color(
          e,
          end,
          (v) => setSlideColor(p, targetSlide, slideColor(p, targetSlide), v),
          'Bottom color',
        ),
        button('Remove gradient', undefined, () =>
          e.change(() => setSlideColor(p, targetSlide, slideColor(p, targetSlide))),
        ),
      );
    panel.append(
      button('Apply background to all slides', undefined, () =>
        e.change(() =>
          setAllColors(p, slideColor(p, targetSlide), p.gradientEnds?.[targetSlide] ?? null),
        ),
      ),
    );
    function palette(title: string, values: Record<string, string | readonly [string, string]>) {
      const heading = document.createElement('h3');
      heading.textContent = title;
      panel.append(heading);
      const group = grid();
      group.classList.add('swatches');
      for (const [name, value] of Object.entries(values)) {
        const [top, bottom] = typeof value === 'string' ? [value, null] : value;
        const swatch = button(
          name,
          undefined,
          () => e.change(() => setSlideColor(p, targetSlide, top, bottom)),
          true,
        );
        swatch.style.background = bottom ? 'linear-gradient(' + top + ',' + bottom + ')' : top;
        swatch.className = 'swatch';
        swatch.setAttribute(
          'aria-pressed',
          String(
            base.toLowerCase() === top.toLowerCase() &&
              (end?.toLowerCase() ?? null) === (bottom?.toLowerCase() ?? null),
          ),
        );
        group.append(swatch);
      }
    }
    palette('Gradients', gradients);
    palette('Solid colors', solids);
    note('Full-bleed photos cover the background.');
  }
  function layers() {
    if (!e.project.layers.length) note('Add media or text to create a layer.');
    for (const [i, layer] of e.project.layers.entries()) {
      const row = document.createElement('div');
      row.className = 'layer-row' + (layer.hidden ? ' is-hidden' : '');
      const empty = layer.kind === 'photo' && !layer.source;
      const label =
        layer.kind === 'text'
          ? layer.value
          : layer.kind === 'sticker'
            ? (layer.motion ?? layer.design)
            : !layer.source
              ? 'Empty slot ' + (i + 1)
              : (e.images.get(layer.source)?.clip ? 'Video ' : 'Photo ') + (i + 1);
      const item = button(
        label,
        layer.kind === 'text' ? 'Type' : empty ? 'CirclePlus' : undefined,
        () => select(layer),
      );
      if (layer.kind === 'photo' && layer.source) {
        const poster = e.images.get(layer.source);
        if (poster) item.prepend(poster.cloneNode());
      }
      const toggleHide = button(
        layer.hidden ? 'Show layer' : 'Hide layer',
        layer.hidden ? 'EyeOff' : 'Eye',
        () =>
          e.change(() => {
            if (layer.hidden) delete layer.hidden;
            else layer.hidden = true;
          }),
        true,
      );
      toggleHide.setAttribute('aria-pressed', String(Boolean(layer.hidden)));
      const toggleLock = button(
        layer.locked ? 'Unlock layer' : 'Lock layer',
        layer.locked ? 'Lock' : 'Unlock',
        () =>
          e.change(() => {
            if (layer.locked) delete layer.locked;
            else layer.locked = true;
          }),
        true,
      );
      toggleLock.setAttribute('aria-pressed', String(Boolean(layer.locked)));
      row.append(item, toggleHide, toggleLock, layerGrip(panel, e, layer, item.title));
      panel.prepend(row);
    }
  }
  let photoTool: PhotoTool = 'Crop';
  let previousTab: Tab | undefined;
  let previousSelection: Layer | undefined;
  function refresh() {
    if (active === 'Edit' && !e.selected) active = mobile.matches ? undefined : 'Media';
    const resetScroll = active !== previousTab || previousSelection !== e.selected;
    if (resetScroll)
      photoTool =
        e.selected?.kind === 'photo'
          ? !e.selected.source
            ? 'Size'
            : e.images.get(e.selected.source)?.clip
              ? 'Clip'
              : 'Crop'
          : 'Crop';
    if (resetScroll || !active) setExpanded(false);
    previousTab = active;
    previousSelection = e.selected;
    const scroll = resetScroll ? 0 : panel.scrollTop;
    document.body.classList.toggle('open', !!active);
    document.body.classList.toggle('editing', active === 'Edit');
    if (e.cropping !== e.selected || e.pan || active === 'Edit' || e.selected?.locked)
      e.cropping = undefined;
    crop.hidden =
      e.selected?.kind !== 'photo' ||
      !e.selected.source ||
      Boolean(e.selected.locked || e.selected.hidden);
    crop.textContent = e.cropping ? 'Done' : 'Crop';
    crop.setAttribute('aria-label', e.cropping ? 'Finish crop' : 'Crop');
    crop.setAttribute('aria-pressed', String(!!e.cropping));
    toolbar.hidden = !e.selected || e.pan;
    toolbar.querySelector<HTMLButtonElement>('[aria-label="Delete"]')!.disabled = Boolean(
      e.selected?.locked,
    );
    for (const b of nav.querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(b.dataset.tab === active));
    if (!active) {
      panel.replaceChildren();
      return;
    }
    panel.dataset.section = active;
    const layer = e.selected;
    get('heading').textContent =
      active === 'Edit' && layer
        ? layer.kind === 'photo'
          ? !layer.source
            ? 'Empty slot'
            : e.images.get(layer.source)?.clip
              ? 'Edit video'
              : 'Edit photo'
          : layer.kind === 'text'
            ? 'Edit text'
            : 'Edit sticker'
        : active;
    get('close').setAttribute(
      'aria-label',
      active === 'Edit' && mobile.matches ? 'Done' : 'Close panel',
    );
    panel.replaceChildren();
    const renderers = {
      Media: photos,
      Layouts: presets,
      Text: text,
      Stickers: () => stickerPicker(panel, e, select),
      Background: background,
      Layers: layers,
      Edit: () =>
        inspector(
          panel,
          e,
          () => {
            if (e.selected?.kind === 'photo') pick(e.selected);
          },
          photoTool,
          (next) => {
            photoTool = next;
            panel.scrollTop = 0;
            get('sidebar').scrollTop = 0;
            refresh();
            panel
              .querySelector<HTMLButtonElement>('.photo-tools [aria-pressed=true]')
              ?.focus({ preventScroll: true });
          },
        ),
    };
    renderers[active]();
    panel.scrollTop = scroll;
    if (resetScroll) get('sidebar').scrollTop = 0;
  }
  return {
    refresh,
    show,
    target(index: number) {
      targetSlide = index;
    },
  };
}
