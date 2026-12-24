import { History } from '../core/history.ts';
import { align } from '../core/geometry.ts';
import { arrange, type Layout } from '../core/layouts.ts';
import {
  blank,
  WIDTH,
  photo,
  height,
  type Photo,
  type Project,
  type Layer,
  clamp,
} from '../core/model.ts';
import { save } from '../services/draft.ts';
import { sampleKeys, type Images } from '../services/images.ts';

export class Editor {
  project: Project;
  images: Images;
  history = new History();
  selected?: Layer;
  cropping?: Photo;
  snap = true;
  pan = false;
  zoom = 1;
  scale = 1;
  center = WIDTH / 2;
  guides: Partial<{ x: number; y: number }> = {};
  refresh = () => {};
  paint = () => {};
  report = (_message: string) => {};
  missingMedia = 0;
  private clearPending = false;
  private failed = false;
  private timer?: number;
  private writing: Promise<void> = Promise.resolve();

  constructor(project: Project, images: Images) {
    this.project = project;
    this.images = images;
  }
  begin() {
    this.history.begin(this.project);
  }
  commit() {
    if (this.history.commit(this.project)) this.persist();
    this.guides = {};
    this.refresh();
  }
  change(edit: () => void) {
    this.begin();
    edit();
    this.commit();
  }
  persist() {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.flushDraft(), 300);
  }
  clearProject() {
    for (const id of this.images.keys()) if (!sampleKeys.includes(id)) this.images.delete(id);
    this.project = blank();
    this.history = new History();
    this.selected = undefined;
    this.cropping = undefined;
    this.clearDraftMedia();
    this.refresh();
  }
  clearDraftMedia() {
    this.clearPending = true;
    this.missingMedia = 0;
    this.persist();
  }
  flushDraft() {
    if (this.timer === undefined) return;
    clearTimeout(this.timer);
    this.timer = undefined;
    const snapshot = structuredClone(this.project);
    const recovery = this.history.recovery(this.project);
    const images = new Map(this.images);
    const clear = this.clearPending;
    this.failed = false;
    const next = this.writing
      .catch(() => {})
      .then(() => save(snapshot, images, undefined, clear, recovery));
    this.writing = next;
    // Report background errors without converting the promise awaited by project switching to success.
    void next.then(
      () => {
        if (this.writing === next && clear) this.clearPending = false;
      },
      () => {
        if (this.writing === next) {
          this.failed = true;
          this.report('Draft storage unavailable. Export before leaving.');
        }
      },
    );
  }
  async finishDraft() {
    // A second attempt to leave can retry after storage has been freed.
    if (this.failed && this.timer === undefined) this.persist();
    for (;;) {
      this.flushDraft();
      const pending = this.writing;
      await pending;
      if (pending === this.writing && this.timer === undefined) return;
    }
  }
  undo(redo = false) {
    const selected = this.selected;
    const index = selected ? this.project.layers.indexOf(selected) : -1;
    const count = this.project.layers.length;
    this.project = this.history.step(this.project, redo);
    const restored = this.project.layers[index];
    this.selected =
      count === this.project.layers.length &&
      restored &&
      selected?.kind === restored.kind &&
      (restored.kind !== 'photo' ||
        (selected.kind === 'photo' && selected.source === restored.source))
        ? restored
        : undefined;
    this.persist();
    this.refresh();
  }
  insert(layer: Layer) {
    this.change(() => {
      this.project.layers.push(layer);
      this.selected = layer;
      this.pan = false;
    });
  }
  addPhoto(id: string) {
    const image = this.images.get(id)!;
    const ratio = image.naturalWidth / image.naturalHeight;
    const w = Math.min(WIDTH * 0.76, height(this.project) * 0.76 * ratio);
    this.insert(photo(id, this.center, height(this.project) / 2, w, w / ratio));
  }
  apply(ids: string[], style: Layout) {
    this.change(() => {
      arrange(this.project, ids, style);
      this.selected = undefined;
      this.zoom = 1;
    });
  }
  move(layer: Layer, x: number, y: number, snap = this.snap) {
    if (layer.locked) return;
    this.guides = align(this.project, layer, { x, y }, snap ? 6 / this.scale : 0);
  }
  layerAction(action: 'remove' | 'duplicate' | 'front' | 'back' | 'center') {
    const layer = this.selected;
    if (!layer) return;
    const p = this.project;
    if (action === 'duplicate') {
      const copy = structuredClone(layer);
      delete copy.locked;
      this.insert({
        ...copy,
        x: clamp(layer.x + 45, 0, p.count * WIDTH),
        y: clamp(layer.y + 45, 0, height(p)),
      });
      return;
    }
    if (layer.locked) return;
    this.change(() => {
      if (action === 'center') {
        layer.x = (Math.min(p.count - 1, Math.floor(layer.x / WIDTH)) + 0.5) * WIDTH;
        layer.y = height(p) / 2;
        return;
      }
      const index = p.layers.indexOf(layer);
      if (index < 0) {
        this.selected = undefined;
        return;
      }
      p.layers.splice(index, 1);
      if (action === 'remove') this.selected = undefined;
      if (action === 'front') p.layers.push(layer);
      if (action === 'back') p.layers.unshift(layer);
    });
  }
}
