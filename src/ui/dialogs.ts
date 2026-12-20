import { galleryActions } from './android.ts';
import { height, WIDTH, type Project } from '../core/model.ts';
import { render } from '../editor/render.ts';
import { canvas, type Images } from '../services/images.ts';
import { bundle, download, slides } from '../services/export.ts';
import { button, get } from './dom.ts';

const modal = get<HTMLDialogElement>('modal');
const content = get('content');
get('dismiss').onclick = () => modal.close();
modal.onclose = () => content.replaceChildren();

function open(title: string) {
  get('dialog-title').textContent = title;
  content.replaceChildren();
  modal.showModal();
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
  function update() {
    const n = Math.round(viewport.scrollLeft / viewport.clientWidth) + 1;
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
  content.append(viewport, controls);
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
  try {
    const files = await slides(
      p,
      images,
      (n) => (status.textContent = 'Rendering ' + n + ' of ' + p.count),
    );
    if (!modal.open || !status.isConnected) return;
    status.textContent =
      WIDTH + ' × ' + height(p) + ' px · JPEG · Select in order when posting to Instagram.';
    if (window.FoliaGallery) {
      galleryActions(content, status, files, window.FoliaGallery);
      return;
    }
    const list = document.createElement('div');
    list.className = 'files';
    files.forEach((f, index) => {
      const b = button('Slide ' + (index + 1), 'Download', () => download(f, f.name));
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
        button('Share photos', 'Share2', async () => {
          try {
            await navigator.share({ files });
          } catch (e) {
            if ((e as Error).name !== 'AbortError')
              status.textContent = 'Sharing unavailable. Download the photos instead.';
          }
        }),
      );
    }
  } catch {
    status.textContent = 'Export failed. Try fewer slides or smaller images.';
  }
}
