import { History } from '../core/history.ts';
import { align } from '../core/geometry.ts';
import { arrange, type Layout } from '../core/layouts.ts';
import { WIDTH, photo, height, type Project, type Layer, clamp } from '../core/model.ts';
import { save } from '../services/draft.ts';
import type { Images } from '../services/images.ts';

export class Editor {
  project: Project;
  images: Images;
  history = new History();
  selected?: Layer;
  snap = true;
  pan = false;
  zoom = 1;
  scale = 1;
  center = WIDTH / 2;
  guides: Partial<{ x: number; y: number }> = {};
  refresh = () => {};
  paint = () => {};
  report = (_message: string) => {};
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
  flushDraft() {
    if (this.timer === undefined) return;
    clearTimeout(this.timer);
    this.timer = undefined;
    const snapshot = structuredClone(this.project);
    const images = new Map(this.images);
    const next = this.writing
      .catch(() => {})
      .then(() => save(snapshot, images))
      .catch(() => this.report('Draft storage unavailable. Export before leaving.'));
    this.writing = next;
  }
  async finishDraft() {
    this.flushDraft();
    await this.writing;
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
    this.guides = align(this.project, layer, { x, y }, snap ? 6 / this.scale : 0);
  }
  layerAction(action: 'remove' | 'duplicate' | 'front' | 'back' | 'center') {
    const layer = this.selected;
    if (!layer) return;
    const p = this.project;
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
