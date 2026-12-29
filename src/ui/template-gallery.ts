import '../styles/gallery.css';
import { height, WIDTH, type Project } from '../core/model.ts';
import { categories, templateSlides, type Template } from '../core/template-parts.ts';
import { compose, templates } from '../core/templates.ts';
import type { Editor } from '../editor/editor.ts';
import { render } from '../editor/render.ts';
import { sampleKeys } from '../services/images.ts';
import { button } from './dom.ts';

import { templateTerms, matchesTemplate } from '../core/template-search.ts';
import { templatePreview } from './template-preview.ts';

const styleFilters = ['All', '3 slides', '4–5 slides', 'Gradient', 'Torn'] as const;
type StyleFilter = (typeof styleFilters)[number];

function matchesStyle(t: Template, style: StyleFilter) {
  if (style === 'All') return true;
  if (style === '3 slides') return templateSlides(t) === 3;
  if (style === '4–5 slides') return templateSlides(t) >= 4;
  if (style === 'Gradient') return Boolean(t.gradientEnds?.some(Boolean));
  return t.layers.some((l) => l.kind === 'photo' && Boolean(l.tear));
}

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
  search.placeholder = 'Search filmstrip, timeline, travel, gradient…';
  search.setAttribute('aria-label', 'Search templates');
  const filters = document.createElement('div');
  filters.className = 'filters';
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Filter by category');
  const styleRow = document.createElement('div');
  styleRow.className = 'style-filters';
  styleRow.setAttribute('role', 'group');
  styleRow.setAttribute('aria-label', 'Filter by layout style');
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
  notice.append(count, ' · 3–5 slides · ', mediaSource);
  const help = document.createElement('p');
  help.textContent = 'Select a design to inspect individual slides or the full panorama.';
  controls.append(search, filters, categoryMenu, styleRow, notice);
  host.append(controls, grid, help);
  const empty = document.createElement('p');
  empty.setAttribute('role', 'status');
  empty.setAttribute('aria-live', 'polite');
  empty.textContent = 'No matches. Try another category, layout filter, or search term.';
  const reset = button('Clear filters', undefined, () => {
    search.value = '';
    selected = 'All';
    selectedStyle = 'All';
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
        const slides = templateSlides(design);
        surface.width = (WIDTH / 5) * slides;
        surface.height = height(editor.project) / 5;
        render(surface, project(design), editor.images);
        observer.unobserve(surface);
      }
    },
    { root: grid, rootMargin: '160px' },
  );
  const cards = templates.map((t) => {
    const slides = templateSlides(t);
    const card = button(t.name, undefined, () => inspect(t, card));
    card.className = 'template' + (slides >= 4 ? ' wide' : '');
    const preview = document.createElement('canvas');
    preview.setAttribute('aria-hidden', 'true');
    preview.style.aspectRatio = WIDTH * slides + ' / ' + height(editor.project);
    preview.style.background = t.background;
    const label = document.createElement('span');
    label.textContent = t.name;
    const meta = document.createElement('small');
    const photoCount = t.layers.filter((l) => l.kind === 'photo').length;
    const parts: string[] = [t.category];
    if (slides !== 3) parts.push(slides + ' slides');
    parts.push(photoCount + (photoCount === 1 ? ' photo' : ' photos'));
    meta.textContent = parts.join(' · ');
    card.replaceChildren(preview, label, meta);
    if (slides >= 4 || t.gradientEnds?.some(Boolean)) {
      const badge = document.createElement('em');
      badge.className = 'template-badge';
      badge.textContent = slides >= 4 ? slides + ' slides' : 'Gradient';
      card.append(badge);
    }
    card.setAttribute('aria-label', 'Preview ' + t.name + ', ' + meta.textContent);
    grid.append(card);
    designs.set(preview, t);
    observer.observe(preview);
    const terms = templateTerms(t);
    return { t, card, terms };
  });
  let selected = 'All';
  let selectedStyle: StyleFilter = 'All';
  function update() {
    let total = 0;
    const query = search.value;
    for (const { t, card, terms } of cards) {
      card.hidden =
        (selected !== 'All' && selected !== t.category) ||
        !matchesStyle(t, selectedStyle) ||
        !matchesTemplate(terms, query);
      if (!card.hidden) total++;
    }
    for (const b of filters.querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(b.textContent === selected));
    for (const b of styleRow.querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(b.textContent === selectedStyle));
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
  for (const style of styleFilters) {
    const chip = button(style, undefined, () => {
      selectedStyle = style;
      update();
    });
    styleRow.append(chip);
  }
  search.oninput = update;
  update();
  return () => {
    disposePreview();
    observer.disconnect();
  };
}
