import { importVideo } from '../services/video.ts';
import { get, toast } from './dom.ts';
import { sampleKeys, importImage } from '../services/images.ts';
import { example, type Photo } from '../core/model.ts';
import { compose, templates } from '../core/templates.ts';
import { arrange } from '../core/layouts.ts';
import type { Editor } from '../editor/editor.ts';

export function imports(e: Editor, onFinish: () => void) {
  const picker = get<HTMLInputElement>('upload');
  let replacing: Photo | undefined;
  function pick(replace?: Photo) {
    replacing = replace;
    picker.multiple = !replace;
    picker.click();
  }
  async function upload(files: File[], target?: Photo) {
    const keys: string[] = [];
    for (const file of files) {
      try {
        const video = file.type.startsWith('video/') || /\.(mp4|m4v|webm|mov)$/i.test(file.name);
        const image = video ? await importVideo(file) : await importImage(file);
        const id = crypto.randomUUID();
        e.images.set(id, image);
        keys.push(id);
      } catch {
        toast('Could not open this file. Try JPEG, PNG or H.264 MP4.');
      }
    }
    if (!keys.length) return;
    const snapshot = JSON.stringify(e.project.layers);
    const demo =
      !target &&
      e.project.layers.some((l) => l.kind === 'photo' && sampleKeys.includes(l.source)) &&
      templates.find(
        (t) => JSON.stringify(compose(e.project, t, sampleKeys, new Set()).layers) === snapshot,
      );
    if (demo) {
      e.change(() => {
        e.project = compose(
          e.project,
          demo,
          keys,
          new Set(keys.filter((id) => e.images.get(id)?.clip)),
        );
        e.selected = undefined;
      });
    } else if (target && e.project.layers.includes(target)) {
      e.change(() =>
        Object.assign(target, {
          source: keys[0],
          start: undefined,
          end: undefined,
          muted: false,
          zoom: 1,
          focusX: 0.5,
          focusY: 0.5,
        }),
      );
    } else if (
      !e.project.layers.length ||
      JSON.stringify(e.project.layers) === JSON.stringify(example().layers)
    ) {
      e.change(() => {
        e.project.title = 'Untitled carousel';
        arrange(e.project, keys, 'Full bleed');
        e.selected = undefined;
      });
    } else {
      e.addPhoto(keys[0]);
      if (keys.length > 1) toast('Files added to Media. Use Layouts to arrange all.');
    }
    onFinish();
  }
  picker.onchange = () => {
    const files = Array.from(picker.files ?? []);
    picker.value = '';
    void upload(files, replacing);
  };
  document.ondragover = (event) => event.preventDefault();
  document.ondrop = (event) => {
    event.preventDefault();
    void upload(Array.from(event.dataTransfer?.files ?? []));
  };
  const userIds = () => [...e.images.keys()].filter((id) => !sampleKeys.includes(id));

  return { pick, userIds };
}
