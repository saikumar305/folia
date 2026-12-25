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
  const previous = button('Previous slide', 'ChevronLeft', () => show(index - 1), true);
  const next = button('Next slide', 'ChevronRight', () => show(index + 1), true);
  function show(i: number) {
    index = (i + project.count) % project.count;
    status.textContent = 'Slide ' + (index + 1) + ' of ' + project.count;
    const captions = project.layers
      .filter((l) => Math.floor(l.x / WIDTH) === index)
      .map((l) => (l.kind === 'text' ? l.value : ''))
      .filter(Boolean);
    preview.setAttribute('aria-label', [status.textContent, ...captions].join(', '));
    render(preview, project, images, index);
  }
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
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
  controls.append(previous, status, next);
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
  note.textContent = source + ' · Replaces the canvas. You can undo.';
  const actions = document.createElement('div');
  actions.className = 'detail-actions';
  const apply = button('Use template', undefined, () => choose(project));
  apply.className = 'primary';
  actions.append(button('Back', 'ChevronLeft', back), apply);
  view.append(heading, stage, controls, note, actions);
  show(0);
  return {
    view,
    dispose: () => document.removeEventListener('keydown', onKey),
  };
}
