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
    const files = await slides(
      p,
      images,
      (n, f) =>
        (status.textContent =
          'Rendering ' +
          n +
          ' of ' +
          p.count +
          (f === undefined ? '' : ' · ' + Math.round(100 * f) + '% · Keep Folia open')),
      controller.signal,
    );
    if (!modal.open || !status.isConnected) return;
    status.textContent =
      (files.some((file) => file.type === 'video/mp4')
        ? files.some((file) => file.type === 'image/jpeg')
          ? 'MP4 video and JPEG stills'
          : 'MP4 video'
        : WIDTH + ' × ' + height(p) + ' px · JPEG') + ' · Select in numbered order in Instagram.';
    const list = document.createElement('div');
    list.className = 'files';
    files.forEach((f, index) => {
      const b = button(
        'Slide ' + (index + 1) + (f.type === 'video/mp4' ? ' · MP4' : ' · JPG'),
        'Download',
        () => download(f, f.name),
      );
      list.append(b);
    });
    content.append(list);
    if (files.length > 1) {
      const zip = button('Download all (.zip)', 'Download', async () => {
        zip.disabled = true;
        try {
          download(await bundle(files), 'folia-carousel.zip');
        } catch {
          status.textContent = 'ZIP failed. Save the slides individually.';
        } finally {
          zip.disabled = false;
        }
      });
      zip.className = 'primary';
      content.append(zip);
    }
    if (navigator.canShare?.({ files })) {
      content.append(
        button('Share media', 'Share2', async () => {
          try {
            await navigator.share({ files });
          } catch (e) {
            if ((e as Error).name !== 'AbortError')
              status.textContent = 'Sharing unavailable. Download the photos instead.';
          }
        }),
      );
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
