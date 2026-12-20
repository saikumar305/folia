import { saveToGallery, type Gallery } from '../services/gallery.ts';
import { button } from './dom.ts';

export function galleryActions(
  content: HTMLElement,
  status: HTMLElement,
  files: File[],
  gallery: Gallery,
) {
  const share = button('Share saved photos', 'Share2', () => gallery.share());
  share.hidden = true;
  const save = button('Save to Gallery', 'Download', async () => {
    let saved = 0;
    save.disabled = true;
    status.textContent = 'Saving to Pictures/Folia…';
    try {
      await saveToGallery(gallery, files, (n) => {
        saved = n;
        status.textContent = 'Saved ' + n + ' of ' + files.length;
      });
      status.textContent =
        'Saved ' +
        saved +
        (saved === 1 ? ' photo' : ' photos') +
        ' to Pictures/Folia. Select them in numbered order in Instagram.';
      save.hidden = true;
      share.hidden = false;
    } catch {
      status.textContent =
        'Saved ' + saved + ' of ' + files.length + ' photos. Check free space and try again.';
      save.disabled = false;
    }
  });
  save.className = 'primary';
  share.className = 'primary';
  content.append(save, share);
}
