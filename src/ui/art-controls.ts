import { loopPicker } from './loop-picker.ts';
import { messages } from './messages.ts';
import { collections, shapes, type Shape, type StickerId } from '../core/art.ts';
import { wideStickers } from '../core/sticker-packs.ts';
import { caption, height, type Photo, type Layer } from '../core/model.ts';
import { fitArt } from '../editor/art.ts';
import type { Editor } from '../editor/editor.ts';
import { button } from './dom.ts';

const curatedColors: Partial<Record<StickerId, string>> = {
  '3D Heart': '#eb3358',
  '3D Star': '#f7b529',
  '3D Smile': '#ffcb3c',
  '3D Cloud': '#78bcff',
  '3D Flower': '#ee6eb5',
  '3D Gem': '#5b7cfa',
  '3D Bolt': '#ff9f1c',
  '3D Balloon': '#ff5c52',
  '3D Crescent': '#9e7df5',
  '3D Orb': '#26c2b8',
  '3D Music': '#e85999',
  '3D Spark': '#7b61ff',
  Polaroid: '#3f7fb8',
  'Washi Mint': '#89d4be',
  'Washi Kraft': '#d4b181',
  Postage: '#d85745',
  Sunburst: '#f2a428',
  Paperclip: '#94a0b2',
  Pushpin: '#df3f4d',
  'Film Strip': '#4a88c5',
  'Ticket Stub': '#e26a3c',
};

const shortLabels: Record<string, string> = {
  'All stickers': 'All',
  '3D Figures': '3D',
  'Die-Cut & Badges': 'Die-Cut',
  'Animated GIFs': 'GIFs',
  'Doodle arrows': 'Doodles',
  'Text bubbles': 'Bubbles',
};

function preview(id: StickerId | undefined, color: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 120;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.translate(60, 60);
  if (id) {
    const wide = wideStickers.has(id);
    const h = id === 'Tape' || id === 'Underline' ? 40 : wide ? 78 : 104;
    fitArt(ctx, id, 108, h);
  } else ctx.fillRect(-52, -44, 104, 88);
  return canvas;
}

function section(panel: HTMLElement, title: string, className: string, count?: number) {
  const group = document.createElement('fieldset');
  group.className = 'paper sticker-pack';
  group.dataset.pack = title;
  const legend = document.createElement('legend');
  legend.textContent = title;
  if (count !== undefined) {
    const badge = document.createElement('span');
    badge.className = 'pack-count';
    badge.textContent = String(count);
    legend.append(badge);
  }
  const choices = document.createElement('div');
  choices.className = className;
  group.append(legend, choices);
  panel.append(group);
  return choices;
}

export function shapeControls(panel: HTMLElement, e: Editor, photo: Photo) {
  const group = section(panel, 'Shape', 'paper-options masks');
  for (const id of [undefined, ...(Object.keys(shapes) as Shape[])]) {
    const label = id ?? 'Original';
    const b = button(label, undefined, () => {
      if (id === photo.shape) return;
      e.change(() => {
        if (id) photo.shape = id;
        else delete photo.shape;
      });
    });
    b.prepend(preview(id, '#d6563e'));
    b.setAttribute('aria-label', 'Shape · ' + label);
    b.setAttribute('aria-pressed', String(photo.shape === id));
    group.append(b);
  }
}

export function stickerPicker(panel: HTMLElement, e: Editor, select: (l: Layer) => void) {
  function add(layer: Layer) {
    e.insert(layer);
    select(layer);
  }

  // Sticky top bar: instant search + 1-tap category pill strip.
  const bar = document.createElement('div');
  bar.className = 'sticker-toolbar';

  const search = document.createElement('input');
  search.type = 'search';
  search.className = 'sticker-filter';
  search.placeholder = 'Search 3D, tape, arrow, heart…';
  search.setAttribute('aria-label', 'Search stickers');

  const chips = document.createElement('div');
  chips.className = 'sticker-chips';
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Sticker collections');

  const names = [
    'All stickers',
    '3D Figures',
    'Die-Cut & Badges',
    'Animated GIFs',
    ...Object.keys(collections).filter((k) => k !== '3D Figures' && k !== 'Die-Cut & Badges'),
    'Text bubbles',
    'Classics',
  ];
  let activePack = 'All stickers';

  bar.append(search, chips);
  panel.append(bar);

  const orderedEntries = Object.entries(collections).filter(
    ([k]) => k === '3D Figures' || k === 'Die-Cut & Badges',
  );
  const y = height(e.project) / 2;

  const renderCollection = (name: string, items: Record<string, string>) => {
    const keys = Object.keys(items) as StickerId[];
    const group = section(panel, name, 'grid stickers', keys.length);
    const doodle = name === 'Doodle arrows';
    const rich = name === '3D Figures' || name === 'Die-Cut & Badges';
    const palette =
      doodle || name === 'Arrows' ? ['#292635'] : ['#ee5143', '#f5ae28', '#7363cb', '#16877c'];
    if (rich) group.classList.add('rich-stickers');
    for (const [i, design] of keys.entries()) {
      const color = curatedColors[design] ?? palette[i % palette.length];
      const wide = wideStickers.has(design);
      const isTape = design === 'Tape' || design === 'Underline';
      const b = button(
        design,
        undefined,
        () =>
          add({
            kind: 'sticker',
            design,
            color,
            x: e.center,
            y,
            w: doodle ? 420 : wide ? 420 : 285,
            h: doodle ? (design === 'Wiggle' ? 240 : 440) : isTape ? 145 : wide ? 260 : 285,
            angle: 0,
          }),
        true,
      );
      b.dataset.search = (design + ' ' + name).toLowerCase();
      b.append(preview(design, color));
      if (rich) {
        const captionTag = document.createElement('span');
        captionTag.className = 'sticker-name';
        captionTag.textContent = design.replace(/^3D /, '');
        b.append(captionTag);
      }
      group.append(b);
    }
  };

  for (const [name, items] of orderedEntries) renderCollection(name, items);
  loopPicker(section(panel, 'Animated GIFs', 'grid stickers loops', 6), e, add);
  for (const [name, items] of Object.entries(collections)) {
    if (name === '3D Figures' || name === 'Die-Cut & Badges') continue;
    renderCollection(name, items);
  }
  const bubbles = document.createElement('div');
  bubbles.className = 'bubble-pack sticker-pack';
  bubbles.dataset.pack = 'Text bubbles';
  panel.append(bubbles);
  messages(bubbles, e, select);
  const classicSymbols = ['☼', '✿', '♡', '★', '✧', '☺', '♫', '✈', '❀'];
  const classics = section(panel, 'Classics', 'grid stickers classics', classicSymbols.length);
  const classicNames = [
    'Sun',
    'Blossom',
    'Heart outline',
    'Star symbol',
    'Sparkle glyph',
    'Smiley glyph',
    'Music notes',
    'Airplane glyph',
    'Flower glyph',
  ];
  classicSymbols.forEach((symbol, i) => {
    const b = button(symbol, undefined, () =>
      add(caption(symbol, e.center, y, 265, 265, 'Arial', '#ffd353')),
    );
    b.title = classicNames[i];
    b.setAttribute('aria-label', classicNames[i]);
    b.dataset.search = (symbol + ' ' + classicNames[i] + ' classics').toLowerCase();
    b.style.font = '26px Arial';
    classics.append(b);
  });

  const emptyNote = document.createElement('p');
  emptyNote.className = 'sticker-empty';
  emptyNote.hidden = true;
  emptyNote.textContent = 'No stickers match your search.';
  panel.append(emptyNote);

  const packs = panel.querySelectorAll<HTMLElement>('.sticker-pack');

  function applyFilter() {
    const query = search.value.trim().toLowerCase();
    let visiblePacks = 0;
    for (const pack of packs) {
      const packName = pack.dataset.pack ?? '';
      const matchesPack = activePack === 'All stickers' || packName === activePack;
      if (!matchesPack) {
        pack.hidden = true;
        continue;
      }
      if (!query) {
        pack.hidden = false;
        pack.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.hidden = false));
        visiblePacks++;
        continue;
      }
      let hits = 0;
      const packMatch = packName.toLowerCase().includes(query);
      pack.querySelectorAll<HTMLButtonElement>('button').forEach((b) => {
        const hay = (
          b.dataset.search ?? b.title + ' ' + b.getAttribute('aria-label') + ' ' + packName
        ).toLowerCase();
        const showItem = packMatch || hay.includes(query);
        b.hidden = !showItem;
        if (showItem) hits++;
      });
      pack.hidden = hits === 0;
      if (hits > 0) visiblePacks++;
    }
    emptyNote.hidden = visiblePacks > 0;
    emptyNote.textContent = query
      ? 'No stickers match "' + search.value.trim() + '".'
      : 'No stickers in this pack.';
  }

  for (const name of names) {
    const chip = button(shortLabels[name] ?? name, undefined, () => {
      activePack = name;
      chips
        .querySelectorAll('button')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pack === activePack)));
      applyFilter();
    });
    chip.dataset.pack = name;
    chip.setAttribute('aria-pressed', String(name === activePack));
    chips.append(chip);
  }
  search.oninput = applyFilter;
}
