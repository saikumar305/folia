import { importVideo } from '../services/video.ts';
import { get, toast } from './dom.ts';
import { sampleKeys, importImage } from '../services/images.ts';
import { isUntouchedExample } from '../core/layer-ids.ts';
import { defaultTitle, height, photo, sampleTitle, WIDTH, type Photo } from '../core/model.ts';
import { sampleTemplate, fillTemplate } from '../core/templates.ts';
import { arrange } from '../core/layouts.ts';
import type { Editor } from '../editor/editor.ts';

export type MediaTarget = Photo | { slide: number };

export function imports(e: Editor, onFinish: () => void) {
  const picker = get<HTMLInputElement>('upload');
  let replacing: MediaTarget | undefined;
  function pick(replace?: MediaTarget) {
    replacing = replace;
    picker.multiple = !replace;
    picker.click();
  }
  async function upload(files: File[], target?: MediaTarget) {
    const keys: string[] = [];
    for (const file of files) {
      try {
        const video = file.type.startsWith('video/') || /\.(mp4|m4v|webm|mov)$/i.test(file.name);
        const image = video ? await importVideo(file) : await importImage(file);
        const id = crypto.randomUUID();
        e.images.set(id, image);
        keys.push(id);
      } catch (err) {
        const message =
          err instanceof Error && err.message.includes('too large') ? err.message : '';
        toast(message || 'Could not open this file. Try JPEG, PNG or H.264 MP4.');
      }
    }
    if (!keys.length) return;
    const isSlideTarget = target !== undefined && 'slide' in target;
    const demo = !target && sampleTemplate(e.project, sampleKeys);
    if (demo) {
      e.change(() => {
        fillTemplate(
          e.project,
          demo,
          sampleKeys,
          keys,
          new Set(keys.filter((id) => e.images.get(id)?.clip)),
        );
        e.selected = undefined;
      });
    } else if (isSlideTarget) {
      const h = height(e.project);
      const slide = Math.max(0, Math.min(target.slide, e.project.count - 1));
      e.change(() => {
        if (e.project.title === sampleTitle) e.project.title = defaultTitle;
        const frame = photo(keys[0], (slide + 0.5) * WIDTH, h / 2, WIDTH, h);
        const firstOverlay = e.project.layers.findIndex((l) => l.kind !== 'photo');
        e.project.layers.splice(
          firstOverlay >= 0 ? firstOverlay : e.project.layers.length,
          0,
          frame,
        );
        e.selected = frame;
        e.pan = false;
      });
      if (keys.length > 1) toast('Added to slide ' + (slide + 1) + '. Other files saved to Media.');
    } else if (target && e.project.layers.includes(target)) {
      if (target.locked) return;
      e.fillSlot(target, keys[0]);
      if (keys.length > 1) toast('Filled slot. Other files saved to Media.');
    } else if (!e.project.layers.length || isUntouchedExample(e.project)) {
      e.change(() => {
        if (e.project.title === sampleTitle) e.project.title = defaultTitle;
        arrange(e.project, keys, 'Full bleed');
        e.selected = undefined;
      });
    } else {
      e.addPhoto(keys[0]);
      if (keys.length > 1) toast('Files added to Media. Use Layouts to arrange all.');
    }
    onFinish();
  }
  e.pickMedia = (target) => pick(target);
  e.uploadMedia = (files, target) => void upload(files, target);
  picker.onchange = () => {
    const files = Array.from(picker.files ?? []);
    const target = replacing;
    replacing = undefined;
    picker.value = '';
    void upload(files, target);
  };
  document.ondragover = (event) => event.preventDefault();
  document.ondrop = (event) => {
    event.preventDefault();
    void upload(Array.from(event.dataTransfer?.files ?? []));
  };
  const userIds = () => [...e.images.keys()].filter((id) => !sampleKeys.includes(id));

  return { pick, userIds };
}
