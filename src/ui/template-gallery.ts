import '../styles/gallery.css';
import { height, type Project } from '../core/model.ts';
import { categories, type Template } from '../core/template-parts.ts';
import { compose, templates } from '../core/templates.ts';
import type { Editor } from '../editor/editor.ts';
import { render } from '../editor/render.ts';
import { sampleKeys } from '../services/images.ts';
import { button } from './dom.ts';

import { templateTerms, matchesTemplate } from '../core/template-search.ts';
import { templatePreview } from './template-preview.ts';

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
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Filter by category');
  const categoryMenu = document.createElement('select');
  categoryMenu.setAttribute('aria-label', 'Template category');
  categoryMenu.className = 'category-menu';
  categoryMenu.onchange = () => {
    selected = categoryMenu.value;
    update();
  };
  const grid = document.createElement('div');
  grid.className = 'designs';
  const notice = document.createElement('p');
  notice.className = 'gallery-note';
  const count = document.createElement('strong');
  count.setAttribute('aria-live', 'polite');
  const hasSamples = ids.some((id) => sampleKeys.includes(id));
  const hasOwn = ids.some((id) => !sampleKeys.includes(id));
  const mediaSource = !ids.length
    ? 'No photos yet'
    : hasSamples && hasOwn
      ? 'Your photos + samples'
      : hasSamples
        ? 'Sample photos'
        : 'Your photos';
  notice.append(count, ' · 3 slides each · ', mediaSource);
  const help = document.createElement('p');
  help.textContent = 'Select a design to preview each slide before applying it.';
  controls.append(search, filters, categoryMenu, notice);
  host.append(controls, grid, help);
  const empty = document.createElement('p');
  empty.setAttribute('role', 'status');
  empty.setAttribute('aria-live', 'polite');
  empty.textContent = 'No matches. Try another category or search term.';
  const reset = button('Clear filters', undefined, () => {
    search.value = '';
    selected = 'All';
    update();
    search.focus();
  });
  empty.append(reset);
  grid.append(empty);
  let disposePreview = () => {};
  function inspect(t: Template, card: HTMLButtonElement) {
    disposePreview();
    const scroll = grid.scrollTop;
    const { view: detail, dispose } = templatePreview(
      project(t),
      editor.images,
      ids.length,
      () => {
        disposePreview();
        detail.remove();
        controls.hidden = grid.hidden = help.hidden = false;
        grid.scrollTop = scroll;
        card.focus({ preventScroll: true });
      },
      choose,
    );
    disposePreview = () => {
      dispose();
      disposePreview = () => {};
    };
    controls.hidden = grid.hidden = help.hidden = true;
    host.append(detail);
    detail.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true });
  }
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
    const card = button(t.name, undefined, () => inspect(t, card));
    card.className = 'template';
    const preview = document.createElement('canvas');
    preview.setAttribute('aria-hidden', 'true');
    preview.style.aspectRatio = '3240 / ' + height(editor.project);
    preview.style.background = t.background;
    const label = document.createElement('span');
    label.textContent = t.name;
    const meta = document.createElement('small');
    const photoCount = t.layers.filter((l) => l.kind === 'photo').length;
    meta.textContent = t.category + ' · ' + photoCount + (photoCount === 1 ? ' photo' : ' photos');
    card.replaceChildren(preview, label, meta);
    card.setAttribute('aria-label', 'Preview ' + t.name + ', ' + meta.textContent);
    grid.append(card);
    designs.set(preview, t);
    observer.observe(preview);
    const terms = templateTerms(t);
    return { t, card, terms };
  });
  let selected = 'All';
  function update() {
    let total = 0;
    const query = search.value;
    for (const { t, card, terms } of cards) {
      card.hidden =
        (selected !== 'All' && selected !== t.category) || !matchesTemplate(terms, query);
      if (!card.hidden) total++;
    }
    for (const b of filters.querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(b.textContent === selected));
    categoryMenu.value = selected;
    empty.hidden = total !== 0;
    count.textContent = total + (total === 1 ? ' template' : ' templates');
    grid.scrollTop = 0;
  }
  for (const category of ['All', ...categories]) {
    categoryMenu.add(new Option(category === 'All' ? 'All categories' : category, category));
    const chip = button(category, undefined, () => {
      selected = category;
      update();
      chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    filters.append(chip);
  }
  search.oninput = update;
  update();
  return () => {
    disposePreview();
    observer.disconnect();
  };
}
