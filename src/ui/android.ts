import { saveRenderedSlides, saveToGallery, type Gallery } from '../services/gallery.ts';
import { button } from './dom.ts';

export function galleryActions(
  content: HTMLElement,
  status: HTMLElement,
  files: File[],
  gallery: Gallery,
) {
  const share = button('Share saved media', 'Share2', () => gallery.share());
  share.hidden = true;
  const save = button('Save to Gallery', 'Download', async () => {
    let saved = 0;
    save.disabled = true;
    status.textContent = 'Saving to Gallery…';
    try {
      await saveToGallery(gallery, files, (n) => {
        saved = n;
        status.textContent = 'Saved ' + n + ' of ' + files.length;
      });
      status.textContent =
        'Saved ' +
        saved +
        (saved === 1 ? ' file' : ' files') +
        ' to your Folia gallery album. Select them in numbered order in Instagram.';
      save.hidden = true;
      share.hidden = false;
    } catch {
      status.textContent =
        'Saved ' + saved + ' of ' + files.length + ' files. Check free space and try again.';
      save.disabled = false;
    }
  });
  save.className = 'primary';
  share.className = 'primary';
  content.append(save, share);
}

export function streamingGalleryActions(
  content: HTMLElement,
  status: HTMLElement,
  count: number,
  render: (index: number) => Promise<File>,
  gallery: Gallery,
  signal: AbortSignal,
) {
  let saved = 0;
  const share = button('Share saved media', 'Share2', () => gallery.share());
  share.hidden = true;
  const save = button('Render & save to Gallery', 'Download', async () => {
    save.disabled = true;
    try {
      await saveRenderedSlides(
        gallery,
        count,
        saved,
        render,
        (n) => {
          saved = n;
          status.textContent = 'Saved ' + n + ' of ' + count;
        },
        signal,
      );
      if (signal.aborted) return;
      status.textContent = 'Saved ' + saved + ' of ' + count + ' slides to Gallery.';
      save.hidden = true;
      share.hidden = false;
    } catch (error) {
      if (signal.aborted) return;
      status.textContent =
        'Saved ' +
        saved +
        ' of ' +
        count +
        '. ' +
        (error instanceof Error ? error.message : 'Check free space and retry.');
      save.textContent = 'Retry remaining slides';
      save.disabled = false;
      share.hidden = saved === 0;
    }
  });
  save.className = 'primary';
  share.className = 'primary';
  content.append(save, share);
}
