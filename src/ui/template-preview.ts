import { height, WIDTH, type Project } from '../core/model.ts';
import { render } from '../editor/render.ts';
import { canvas, sampleKeys, type Images } from '../services/images.ts';
import { button } from './dom.ts';

export function templatePreview(
  project: Project,
  images: Images,
  mediaCount: number,
  back: () => void,
  choose: (p: Project) => void,
) {
  const view = document.createElement('section');
  view.className = 'template-detail';
  const heading = document.createElement('h3');
  heading.id = 'template-preview-title';
  heading.tabIndex = -1;
  heading.textContent = project.templateName ?? project.title;
  view.setAttribute('aria-labelledby', heading.id);
  const stage = document.createElement('div');
  stage.className = 'detail-stage';
  const preview = canvas(WIDTH / 1.5, height(project) / 1.5);
  preview.setAttribute('role', 'img');
  stage.append(preview);
  const controls = document.createElement('div');
  controls.className = 'detail-controls';
  const status = document.createElement('span');
  status.setAttribute('aria-live', 'polite');
  let index = 0;
  let panorama = false;
  const previous = button('Previous slide', 'ChevronLeft', () => show(index - 1), true);
  const next = button('Next slide', 'ChevronRight', () => show(index + 1), true);
  const dots = document.createElement('div');
  dots.className = 'slide-dots';
  dots.setAttribute('role', 'group');
  dots.setAttribute('aria-label', 'Jump to slide');
  const dotButtons = Array.from({ length: project.count }, (_, i) => {
    const dot = button('Slide ' + (i + 1), undefined, () => show(i), true);
    dot.textContent = String(i + 1);
    dots.append(dot);
    return dot;
  });
  const modeToggle = button('Panorama view', undefined, () => {
    panorama = !panorama;
    renderCurrent();
  });
  modeToggle.className = 'preview-mode';
  function renderCurrent() {
    modeToggle.textContent = panorama ? 'Single slide' : 'Full panorama';
    modeToggle.setAttribute('aria-pressed', String(panorama));
    previous.hidden = next.hidden = dots.hidden = panorama;
    stage.classList.toggle('is-panorama', panorama);
    if (panorama) {
      preview.width = Math.min(2000, Math.round((WIDTH / 3) * project.count));
      preview.height = Math.round((preview.width * height(project)) / (WIDTH * project.count));
      status.textContent = 'All ' + project.count + ' slides';
      preview.setAttribute(
        'aria-label',
        heading.textContent + ', full seamless panorama, ' + project.count + ' slides',
      );
      render(preview, project, images);
      return;
    }
    preview.width = Math.round(WIDTH / 1.5);
    preview.height = Math.round(height(project) / 1.5);
    status.textContent = 'Slide ' + (index + 1) + ' of ' + project.count;
    dotButtons.forEach((dot, i) => dot.setAttribute('aria-current', String(i === index)));
    const captions = project.layers
      .filter((l) => Math.floor(l.x / WIDTH) === index)
      .map((l) => (l.kind === 'text' ? l.value : ''))
      .filter(Boolean);
    preview.setAttribute('aria-label', [status.textContent, ...captions].join(', '));
    render(preview, project, images, index);
  }
  function show(i: number) {
    panorama = false;
    index = (i + project.count) % project.count;
    renderCurrent();
  }
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || panorama) return;
    const target = e.target as HTMLElement | null;
    if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName)) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      show(index - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      show(index + 1);
    }
  }
  document.addEventListener('keydown', onKey);
  controls.append(previous, status, next, modeToggle);
  const note = document.createElement('p');
  const photos = project.layers.filter((l) => l.kind === 'photo');
  const hasSamples = photos.some((l) => sampleKeys.includes(l.source));
  const hasOwn = photos.some((l) => !sampleKeys.includes(l.source));
  const source = !mediaCount
    ? 'No photos yet'
    : hasSamples && hasOwn
      ? 'Your photos + samples'
      : hasSamples
        ? 'Sample photos'
        : photos.length > mediaCount
          ? 'Your photos repeat'
          : 'Your photos';
  note.textContent =
    source + ' · ' + project.count + ' slides · Replaces the canvas. You can undo.';
  const actions = document.createElement('div');
  actions.className = 'detail-actions';
  const apply = button('Use template', undefined, () => choose(project));
  apply.className = 'primary';
  actions.append(button('Back', 'ChevronLeft', back), apply);
  view.append(heading, stage, controls, dots, note, actions);
  show(0);
  return {
    view,
    dispose: () => document.removeEventListener('keydown', onKey),
  };
}
