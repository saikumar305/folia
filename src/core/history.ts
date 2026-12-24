import type { Layer, Project } from './model.ts';

// History snapshots share immutable media through IDs and Blob references.
export class History {
  private past: Project[] = [];
  private future: Project[] = [];
  private pending?: Project;
  constructor(recovery?: Project) {
    if (recovery) this.past.push(recovery);
  }
  // Keep just the most recent slide reduction recoverable across a reload.
  recovery(current: Project) {
    const prior = this.past.at(-1);
    return prior && prior.count > current.count ? prior : undefined;
  }
  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }

  // Selection follows the same layer across reorder and undo, even for duplicate photos.
  // Keep identities out of saved drafts and project files.
  private identities = new WeakMap<Layer, symbol>();
  findLayer(project: Project, layer: Layer) {
    const id = this.identities.get(layer);
    return project.layers.find(
      (candidate) =>
        candidate === layer || (id !== undefined && this.identities.get(candidate) === id),
    );
  }
  begin(project: Project) {
    if (this.pending) return;
    const copy = structuredClone(project);
    project.layers.forEach((layer, i) => {
      const id = this.identities.get(layer) ?? Symbol();
      this.identities.set(layer, id);
      this.identities.set(copy.layers[i], id);
    });
    this.pending = copy;
  }
  commit(project: Project) {
    const previous = this.pending;
    this.pending = undefined;
    if (!previous || JSON.stringify(previous) === JSON.stringify(project)) return false;
    this.past.push(previous);
    if (this.past.length > 60) this.past.shift();
    this.future = [];
    return true;
  }
  step(project: Project, redo = false) {
    this.commit(project);
    const [from, to] = redo ? [this.future, this.past] : [this.past, this.future];
    const next = from.pop();
    if (!next) return project;
    to.push(project);
    return next;
  }
}
