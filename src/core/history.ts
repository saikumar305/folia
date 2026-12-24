import type { Project } from './model.ts';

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

  begin(project: Project) {
    this.pending ??= structuredClone(project);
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
