import { get, toast } from './dom.ts';
import { sampleKeys, importImage } from '../services/images.ts';
import { example, type Photo } from '../core/model.ts';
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
        const image = await importImage(file);
        const id = crypto.randomUUID();
        e.images.set(id, image);
        keys.push(id);
      } catch {
        toast('Could not read a photo. Try JPEG, PNG or WebP.');
      }
    }
    if (!keys.length) return;
    if (target && e.project.layers.includes(target)) {
      e.change(() => Object.assign(target, { source: keys[0], zoom: 1, focusX: 0.5, focusY: 0.5 }));
    } else if (
      !e.project.layers.length ||
      JSON.stringify(e.project) === JSON.stringify(example())
    ) {
      e.change(() => {
        e.project.title = 'Untitled carousel';
        arrange(e.project, keys, 'Full bleed');
        e.selected = undefined;
      });
    } else {
      e.addPhoto(keys[0]);
      if (keys.length > 1) toast('Photos added to your tray. Use Layouts to arrange all.');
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
