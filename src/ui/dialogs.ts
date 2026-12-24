import policy from '../../public/privacy.html?raw';
import type { Editor } from '../editor/editor.ts';
import { gallery } from './template-gallery.ts';
import { playback } from './playback.ts';
import { streamingGalleryActions } from './android.ts';
import { height, WIDTH, type Project } from '../core/model.ts';
import { render } from '../editor/render.ts';
import { canvas, type Images } from '../services/images.ts';
import { bundle, download, renderSlide, slides, validateExportMedia } from '../services/export.ts';
import { button, get } from './dom.ts';

const modal = get<HTMLDialogElement>('modal');
const content = get('content');
get('dismiss').onclick = () => modal.close();
let cleanup = () => {};
modal.onclose = () => {
  cleanup();
  cleanup = () => {};
  content.replaceChildren();
};

function open(title: string) {
  document
    .querySelectorAll('video, audio')
    .forEach((player) => (player as HTMLMediaElement).pause());
  get('dialog-title').textContent = title;
  content.replaceChildren();
  modal.showModal();
}
export function openTemplates(e: Editor, ids: string[], finish: () => void) {
  modal.classList.add('templates');
  open('Template gallery');
  const dispose = gallery(content, e, ids, (project) => {
    modal.close();
    e.change(() => {
      e.project = project;
      e.selected = undefined;
      e.pan = false;
      e.zoom = 1;
    });
    finish();
  });
  cleanup = () => {
    dispose();
    modal.classList.remove('templates');
  };
}
export function preview(p: Project, images: Images) {
  open('Swipe preview');
  const viewport = document.createElement('div');
  viewport.className = 'swipe';
  const page = document.createElement('span');
  const previous = button('Previous slide', 'ChevronLeft', () => go(-1), true);
  const next = button('Next slide', 'ChevronRight', () => go(1), true);
  const controls = document.createElement('div');
  controls.className = 'row controls';
  controls.append(previous, page, next);
  function go(direction: number) {
    viewport.scrollBy({ left: direction * viewport.clientWidth, behavior: 'smooth' });
  }
  const player = playback(p, images, viewport);
  cleanup = player.stop;
  function update() {
    const n = Math.round(viewport.scrollLeft / viewport.clientWidth) + 1;
    if (n >= 1 && n <= p.count) player.select(n - 1);
    page.textContent = n + ' / ' + p.count;
    previous.disabled = n <= 1;
    next.disabled = n >= p.count;
  }
  for (let i = 0; i < p.count; i++) {
    const c = canvas(540, height(p) / 2);
    render(c, p, images, i);
    viewport.append(c);
  }
  viewport.style.width = 'min(100%, ' + (65 * WIDTH) / height(p) + 'dvh)';
  viewport.onscroll = update;
  content.append(viewport, controls, player.row);
  update();
  modal.onkeydown = (e) => {
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  };
}
export async function exportProject(p: Project, images: Images) {
  open('Export carousel');
  modal.onkeydown = null;
  const status = document.createElement('p');
  content.append(status);
  const controller = new AbortController();
  cleanup = () => controller.abort();
  try {
    validateExportMedia(p, images);
    if (window.FoliaGallery) {
      status.textContent = 'Render and save slides one at a time. Keep Folia open.';
      const cache = new Map<Blob, Promise<AudioBuffer>>();
      streamingGalleryActions(
        content,
        status,
        p.count,
        (index) =>
          renderSlide(
            p,
            images,
            index,
            (n, f) => {
              status.textContent =
                'Rendering ' +
                n +
                ' of ' +
                p.count +
                (f === undefined ? '' : ' · ' + Math.round(f * 100) + '%');
            },
            controller.signal,
            cache,
          ),
        window.FoliaGallery,
        controller.signal,
      );
      return;
    }
    status.textContent = 'Download individual slides to minimize memory, or render a full ZIP.';
    const list = document.createElement('div');
    list.className = 'files';
    const actions: HTMLButtonElement[] = [];
    const progress = (n: number, f?: number) => {
      status.textContent =
        'Rendering ' +
        n +
        ' of ' +
        p.count +
        (f === undefined ? '' : ' · ' + Math.round(100 * f) + '% · Keep Folia open');
    };
    async function run(task: () => Promise<void>) {
      actions.forEach((item) => (item.disabled = true));
      try {
        await task();
      } catch (error) {
        if (!controller.signal.aborted)
          status.textContent =
            'Export failed. ' + (error instanceof Error ? error.message : 'Try fewer slides.');
      } finally {
        actions.forEach((item) => (item.disabled = false));
      }
    }
    for (let i = 0; i < p.count; i++) {
      const item = button('Download slide ' + (i + 1), 'Download', () => {
        void run(async () => {
          const file = await renderSlide(p, images, i, progress, controller.signal);
          controller.signal.throwIfAborted();
          download(file, file.name);
          status.textContent = 'Slide ' + (i + 1) + ' rendered.';
        });
      });
      actions.push(item);
      list.append(item);
    }
    content.append(list);
    if (p.count > 1) {
      const zip = button('Render all (.zip)', 'Download', () => {
        void run(async () => {
          const files = await slides(p, images, progress, controller.signal);
          controller.signal.throwIfAborted();
          const archive = await bundle(files);
          controller.signal.throwIfAborted();
          download(archive, 'folia-carousel.zip');
          status.textContent = 'All slides rendered.';
        });
      });
      zip.className = 'primary';
      actions.push(zip);
      content.append(zip);
    }
    if (typeof navigator.share === 'function') {
      const prepare = button('Prepare media to share', 'Share2', () => {
        void run(async () => {
          const files = await slides(p, images, progress, controller.signal);
          controller.signal.throwIfAborted();
          if (!navigator.canShare?.({ files }))
            throw Error('Sharing unavailable. Download instead.');
          const share = button('Share rendered media', 'Share2', async () => {
            try {
              await navigator.share({ files });
            } catch (error) {
              if ((error as Error).name !== 'AbortError')
                status.textContent = 'Sharing unavailable. Download the slides instead.';
            }
          });
          actions.push(share);
          prepare.hidden = true;
          content.append(share);
          status.textContent = 'Ready to share.';
        });
      });
      actions.push(prepare);
      content.append(prepare);
    }
  } catch (error) {
    if (!controller.signal.aborted)
      status.textContent =
        'Export failed. ' +
        (error instanceof Error ? error.message : 'Try fewer slides or smaller files.');
  }
}

export function openPrivacy() {
  open('Privacy policy');
  const doc = new DOMParser().parseFromString(policy, 'text/html');
  for (const block of doc.querySelectorAll('article > h2, article > p')) {
    const line = document.createElement(block.tagName === 'H2' ? 'h3' : 'p');
    line.textContent = block.textContent;
    line.style.overflowWrap = 'anywhere';
    content.append(line);
  }
  modal.scrollTop = 0;
}
