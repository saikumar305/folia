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
    const count = this.project.layers.length;
    this.project = this.history.step(this.project, redo);
    this.selected =
      selected && count === this.project.layers.length
        ? this.history.findLayer(this.project, selected)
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
    this.guides = align(this.project, layer, { x, y }, snap ? 6 / this.scale : 0);
  }
  moveLayer(layer: Layer, to: number) {
    const layers = this.project.layers;
    const from = layers.indexOf(layer);
    if (from < 0 || from === to || !Number.isInteger(to) || to < 0 || to >= layers.length) return;
    this.change(() => {
      layers.splice(from, 1);
      layers.splice(to, 0, layer);
    });
  }
  layerAction(
    action: 'remove' | 'duplicate' | 'front' | 'back' | 'forward' | 'backward' | 'center',
  ) {
    const layer = this.selected;
    if (!layer) return;
    const p = this.project;
    const index = p.layers.indexOf(layer);
    if (index < 0) {
      this.selected = undefined;
      this.cropping = undefined;
      this.refresh();
      return;
    }
    const destinations = {
      front: p.layers.length - 1,
      back: 0,
      forward: index + 1,
      backward: index - 1,
    };
    if (action !== 'duplicate' && action !== 'remove' && action !== 'center') {
      this.moveLayer(layer, destinations[action]);
      return;
    }
    if (action === 'duplicate') {
      this.insert({
        ...structuredClone(layer),
        x: clamp(layer.x + 45, 0, p.count * WIDTH),
        y: clamp(layer.y + 45, 0, height(p)),
      });
      return;
    }
    this.change(() => {
      if (action === 'center') {
        layer.x = (Math.min(p.count - 1, Math.floor(layer.x / WIDTH)) + 0.5) * WIDTH;
        layer.y = height(p) / 2;
        return;
      }
      p.layers.splice(index, 1);
      this.selected = undefined;
    });
  }
}
