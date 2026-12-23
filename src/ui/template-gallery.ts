import '../styles/gallery.css';
import { height, type Project } from '../core/model.ts';
import { categories, type Template } from '../core/template-parts.ts';
import { compose, templates } from '../core/templates.ts';
import type { Editor } from '../editor/editor.ts';
import { render } from '../editor/render.ts';
import { sampleKeys } from '../services/images.ts';
import { button } from './dom.ts';

const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();

export function gallery(
  host: HTMLElement,
  editor: Editor,
  ids: string[],
  choose: (project: Project) => void,
) {
  const clips = new Set(ids.filter((id) => editor.images.get(id)?.clip));
  const project = (t: Template) => compose(editor.project, t, ids, clips);
  const controls = document.createElement('div');
  const search = document.createElement('input');
  search.type = 'search';
  search.placeholder = 'Search travel, birthday, café…';
  search.setAttribute('aria-label', 'Search templates');
  const filters = document.createElement('div');
  filters.className = 'filters';
  const grid = document.createElement('div');
  grid.className = 'designs';
  const notice = document.createElement('p');
  notice.className = 'gallery-note';
  const count = document.createElement('strong');
  count.setAttribute('aria-live', 'polite');
  notice.append(
    count,
    ' · 3 slides each · ',
    sampleKeys.includes(ids[0]) ? 'Sample photos' : 'Your media',
  );
  const help = document.createElement('p');
  help.textContent =
    'Tap to replace the canvas. Media repeats to fill frames. Undo restores your work.';
  controls.append(search, filters, notice);
  host.append(controls, grid, help);
  const empty = document.createElement('p');
  empty.textContent = 'No matches. Try another category or search term.';
  grid.append(empty);
  // Only paint previews near the viewport. Leave full-size media in the editor.
  const designs = new Map<HTMLCanvasElement, Template>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const item of entries) {
        if (!item.isIntersecting || !(item.target instanceof HTMLCanvasElement)) continue;
        const surface = item.target;
        const design = designs.get(surface);
        if (!design) continue;
        surface.width = 648;
        surface.height = height(editor.project) / 5;
        render(surface, project(design), editor.images);
        observer.unobserve(surface);
      }
    },
    { root: grid, rootMargin: '160px' },
  );
  const cards = templates.map((t) => {
    const card = button(t.name, undefined, () => choose(project(t)));
    card.className = 'template';
    const preview = document.createElement('canvas');
    preview.style.aspectRatio = '3240 / ' + height(editor.project);
    preview.style.background = t.background;
    const meta = document.createElement('small');
    const frames = t.layers.filter((l) => l.kind === 'photo').length;
    meta.textContent = t.category + ' · ' + frames + ' frames';
    card.prepend(preview);
    card.append(meta);
    card.setAttribute('aria-label', t.name + ', ' + meta.textContent);
    grid.append(card);
    designs.set(preview, t);
    observer.observe(preview);
    const terms = normalize(
      [t.name, t.category, ...t.layers.map((l) => (l.kind === 'text' ? l.value : ''))].join(' '),
    );
    return { t, card, terms };
  });
  let selected = 'All';
  function update() {
    let total = 0;
    const query = normalize(search.value);
    for (const { t, card, terms } of cards) {
      card.hidden = (selected !== 'All' && selected !== t.category) || !terms.includes(query);
      if (!card.hidden) total++;
    }
    for (const b of filters.querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(b.textContent === selected));
    empty.hidden = total !== 0;
    count.textContent = total + (total === 1 ? ' template' : ' templates');
    grid.scrollTop = 0;
  }
  for (const category of ['All', ...categories]) {
    const chip = button(category, undefined, () => {
      selected = category;
      update();
      chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    filters.append(chip);
  }
  search.oninput = update;
  update();
  return () => observer.disconnect();
}
