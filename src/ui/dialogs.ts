import { brandPanel } from './brand.ts';
import '../styles/output.css';
import { timeline } from '../core/timeline.ts';
import policy from '../../public/privacy.html?raw';
import type { Editor } from '../editor/editor.ts';
import { gallery } from './template-gallery.ts';
import { playback } from './playback.ts';
import { streamingGalleryActions } from './android.ts';
import { height, WIDTH, type Project } from '../core/model.ts';
import { render } from '../editor/render.ts';
import { canvas, type Images } from '../services/images.ts';
import { download, renderSlide, slides, validateExportMedia } from '../services/export.ts';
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
  modal.onkeydown = null;
  modal.scrollTop = 0;
  if (!modal.open) modal.showModal();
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
  open('Preview');
  modal.classList.add('preview-dialog');
  const viewport = document.createElement('div');
  viewport.className = 'swipe';
  const page = document.createElement('span');
  page.setAttribute('aria-live', 'polite');
  const previous = button('Previous slide', 'ChevronLeft', () => go(-1), true);
  const next = button('Next slide', 'ChevronRight', () => go(1), true);
  const controls = document.createElement('div');
  controls.className = 'row controls';
  controls.append(previous, page, next);
  function go(direction: number) {
    viewport.scrollBy({
      left: direction * viewport.clientWidth,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }
  const player = playback(p, images, viewport);
  cleanup = () => {
    viewport.onscroll = null;
    player.stop();
    modal.classList.remove('preview-dialog');
  };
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
  const proceed = button('Export carousel', 'Download', () => {
    cleanup();
    cleanup = () => {};
    void exportProject(p, images);
    get('dismiss').focus();
  });
  proceed.className = 'primary';
  const actions = document.createElement('div');
  actions.className = 'preview-actions';
  actions.append(controls, player.row, proceed);
  content.append(viewport, actions);
  update();
  modal.onkeydown = (e) => {
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  };
}
export async function exportProject(p: Project, images: Images) {
  open('Export carousel');
  modal.classList.add('export-dialog');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const summary = document.createElement('strong');
  summary.className = 'output-summary';
  summary.textContent =
    p.count +
    (p.count === 1 ? ' slide' : ' slides') +
    ' · ' +
    p.ratio +
    ' · ' +
    WIDTH +
    ' × ' +
    height(p) +
    ' px';
  content.append(summary, status);
  const controller = new AbortController();
  cleanup = () => {
    modal.classList.remove('export-dialog');
    controller.abort();
  };
  try {
    validateExportMedia(p, images);
    const musicCache = new Map<Blob, Promise<AudioBuffer>>();
    if (window.FoliaGallery) {
      status.textContent = 'Render and save slides one at a time. Keep Folia open.';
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
            musicCache,
          ),
        window.FoliaGallery,
        controller.signal,
      );
      return;
    }
    status.textContent = 'Download one slide at a time to use less memory.';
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
    const slideProgress = (n: number, f?: number) => {
      status.textContent =
        'Rendering slide ' +
        n +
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
          const file = await renderSlide(
            p,
            images,
            i,
            slideProgress,
            controller.signal,
            musicCache,
          );
          controller.signal.throwIfAborted();
          download(file, file.name);
          status.textContent = 'Slide ' + (i + 1) + ' rendered.';
        });
      });
      const thumb = canvas(108, height(p) / 10);
      thumb.setAttribute('aria-hidden', 'true');
      const board = get<HTMLCanvasElement>('canvas');
      if (board.width > 0 && board.height > 0) {
        const slice = board.width / p.count;
        thumb
          .getContext('2d')!
          .drawImage(board, i * slice, 0, slice, board.height, 0, 0, thumb.width, thumb.height);
      }
      const seconds = timeline(p, images, i).duration;
      const fileType = seconds ? 'MP4 · ' + seconds.toFixed(1) + ' s' : 'JPEG';
      const meta = document.createElement('span');
      meta.textContent = 'Slide ' + (i + 1);
      const format = document.createElement('small');
      format.textContent = fileType;
      meta.append(format);
      const icon = item.querySelector('svg')!;
      item.replaceChildren(thumb, meta, icon);
      item.setAttribute('aria-description', fileType);
      actions.push(item);
      list.append(item);
    }

    if (p.count > 1) {
      const downloadAll = button('Download all', 'Download', () => {
        void run(async () => {
          let requested = 0;
          try {
            for (let i = 0; i < p.count; i++) {
              controller.signal.throwIfAborted();
              const file = await renderSlide(p, images, i, progress, controller.signal, musicCache);
              controller.signal.throwIfAborted();
              download(file, file.name);
              requested++;
              status.textContent = 'Requested ' + requested + ' of ' + p.count + ' downloads…';
              if (i < p.count - 1) await new Promise((r) => setTimeout(r, 220));
            }
            status.textContent =
              'Requested ' +
              requested +
              ' of ' +
              p.count +
              ' slide downloads. Check your browser downloads — if any were blocked, allow multiple downloads or use the individual slide buttons below.';
          } catch (error) {
            if (!controller.signal.aborted) {
              status.textContent =
                'Requested ' +
                requested +
                ' of ' +
                p.count +
                ' downloads. ' +
                (error instanceof Error ? error.message : 'Try fewer slides.') +
                ' Use the individual slide buttons below to retry.';
            }
          }
        });
      });
      downloadAll.className = 'primary';
      actions.push(downloadAll);
      content.append(downloadAll);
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
    content.append(list);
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
export function openBrandKits(e: Editor) {
  open('Brand kits');
  brandPanel(content, e, () => modal.close());
}
