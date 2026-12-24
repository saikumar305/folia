import { History } from './core/history.ts';
import { resizeSlides } from './core/backgrounds.ts';
import './styles/fonts.css';
import { localFonts, fontSpec } from './core/typography.ts';
import './styles/base.css';
import './styles/sidebar.css';
import './styles/stage.css';
import './styles/mobile.css';
import './styles/slides.css';
import './styles/workspace.css';
import './styles/panels.css';
import { slideStrip } from './ui/slide-strip.ts';
import { button, get, decorate, toast } from './ui/dom.ts';
import { preview, exportProject } from './ui/dialogs.ts';
import { sidebar } from './ui/sidebar.ts';
import { Editor } from './editor/editor.ts';
import { stage } from './editor/stage.ts';
import { activate, createRecoveryDraft, restore } from './services/draft.ts';
import { samples } from './services/images.ts';
import {
  defaultTitle,
  example,
  changeRatio,
  clamp,
  height,
  MAX_SLIDES,
  WIDTH,
  type Ratio,
} from './core/model.ts';

function controls(e: Editor) {
  const title = get<HTMLInputElement>('title');
  const ratio = get<HTMLSelectElement>('format');
  const { resize, goToSlide } = stage(e);
  const panel = sidebar(e, goToSlide);
  const strip = slideStrip(
    e,
    (index) => {
      goToSlide(index);
      panel.target(index);
    },
    () => panel.show(),
  );
  e.report = toast;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) e.flushDraft();
  });
  e.refresh = () => {
    const p = e.project;
    title.value = p.title;
    ratio.value = p.ratio;
    get('count').textContent = p.count + (p.count === 1 ? ' slide' : ' slides');
    get('dimensions').textContent = WIDTH + ' × ' + height(p) + ' px';
    for (const [id, disabled] of Object.entries({
      undo: !e.history.canUndo,
      redo: !e.history.canRedo,
      more: p.count === MAX_SLIDES,
      less: p.count === 1,
      in: e.zoom >= 4,
      out: e.zoom <= 0.35,
    })) {
      get<HTMLButtonElement>(id).disabled = disabled;
    }
    for (const [id, pressed] of Object.entries({ snap: e.snap, hand: e.pan, pointer: !e.pan })) {
      get(id).setAttribute('aria-pressed', String(pressed));
    }
    panel.refresh();
    resize();
    strip.refresh();
  };
  title.onchange = () => e.change(() => (e.project.title = title.value.trim() || defaultTitle));
  ratio.onchange = () => e.change(() => changeRatio(e.project, ratio.value as Ratio));
  get('more').onclick = () => {
    e.change(() => {
      resizeSlides(e.project, e.project.count + 1);
    });
    const viewport = get('viewport');
    viewport.scrollLeft = viewport.scrollWidth;
  };
  get('less').onclick = () => {
    const { count, layers } = e.project;
    const remaining = layers.filter((l) => l.x < (count - 1) * WIDTH);
    const removed = layers.length - remaining.length;
    if (
      removed &&
      !confirm(
        'Remove slide ' +
          count +
          ' and ' +
          removed +
          ' ' +
          (removed === 1 ? 'layer' : 'layers') +
          '?',
      )
    )
      return;
    e.change(() => {
      const p = e.project;
      resizeSlides(p, p.count - 1);
      p.layers = remaining;
      e.selected = undefined;
    });
    toast('Slide ' + count + ' removed. Use Undo to restore it.');
  };
  get('preview').onclick = () => preview(e.project, e.images);
  get('export').onclick = () => exportProject(e.project, e.images);
  get('undo').onclick = () => e.undo();
  get('redo').onclick = () => e.undo(true);
  get('snap').onclick = () => {
    e.snap = !e.snap;
    e.refresh();
  };
  get('pointer').onclick = () => {
    e.pan = false;
    e.refresh();
  };
  get('hand').onclick = () => {
    e.pan = true;
    e.refresh();
  };
  for (const [id, factor] of Object.entries({ in: 1.25, out: 0.8, fit: 0 })) {
    get(id).onclick = () => {
      e.zoom = factor ? clamp(e.zoom * factor, 0.35, 4) : 1;
      e.refresh();
    };
  }
  get('board').ondblclick = () => {
    if (e.selected) panel.show('Edit');
  };
  window.foliaBack = () => {
    const dialog = get<HTMLDialogElement>('modal');
    if (dialog.open) dialog.close();
    else if (e.selected || document.body.classList.contains('open')) panel.show();
    else if (!strip.close()) return false;
    return true;
  };
  document.onkeydown = (event) => {
    if (
      (event.target as Element).matches('input,select,textarea') ||
      get<HTMLDialogElement>('modal').open
    )
      return;
    const key = event.key;
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'z') {
      event.preventDefault();
      e.undo(event.shiftKey);
    } else if (key === 'Escape') {
      if (!strip.close()) panel.show();
    } else if (key === 'Delete' || key === 'Backspace') e.layerAction('remove');
    else if (e.selected && !e.selected.locked && key.startsWith('Arrow')) {
      event.preventDefault();
      const l = e.selected,
        d = event.shiftKey ? 10 : 1;
      e.change(() =>
        e.move(
          l,
          l.x + (key === 'ArrowLeft' ? -d : key === 'ArrowRight' ? d : 0),
          l.y + (key === 'ArrowUp' ? -d : key === 'ArrowDown' ? d : 0),
          false,
        ),
      );
    }
  };
  e.refresh();
}
function recoverDraft() {
  const dialog = document.createElement('dialog');
  const title = document.createElement('h2');
  title.textContent = 'Draft unavailable';
  const message = document.createElement('p');
  message.textContent = 'Your saved draft could not be opened. No changes have been made.';
  dialog.setAttribute('aria-label', title.textContent);
  dialog.oncancel = (event) => event.preventDefault();
  const retry = button('Retry opening draft', undefined, () => location.reload());
  const fresh = button('Start a separate project', undefined, async () => {
    fresh.disabled = true;
    try {
      activate(await createRecoveryDraft());
    } catch {
      message.textContent = 'Could not create a new project. Your original draft is untouched.';
      fresh.disabled = false;
    }
  });
  dialog.append(title, message, retry, fresh);
  document.body.append(dialog);
  dialog.showModal();
}
async function start() {
  decorate();
  const [images] = await Promise.all([
    samples(),
    Promise.allSettled(localFonts.map((font) => document.fonts.load(fontSpec(font, 32)))),
  ]);
  let missing = 0;
  let history = new History();
  let draft;
  try {
    draft = await restore(
      images,
      (count) => (missing = count),
      (prior) => (history = new History(prior)),
    );
  } catch {
    recoverDraft();
    return;
  }
  const editor = new Editor(draft ?? example(), images);
  editor.history = history;
  editor.missingMedia = missing;
  controls(editor);
  if (missing) toast('Some media could not load. Originals kept. Reload to retry.');
}
start().catch(() => toast('Could not load the editor. Please refresh.'));
