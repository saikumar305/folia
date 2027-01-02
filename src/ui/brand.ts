import { applyKit, readKits, type Kit } from '../core/brand.ts';
import { fontSpec, fonts, type Typeface } from '../core/typography.ts';
import type { Editor } from '../editor/editor.ts';
import { download } from '../services/export.ts';
import { button, toast } from './dom.ts';
import '../styles/brand.css';

const key = 'folia.brandKits.v1';
const starter: Kit = {
  name: '',
  heading: 'DM Serif Display',
  body: 'Plus Jakarta Sans',
  ink: '#21382f',
  accent: '#dd623f',
  paper: '#fff4dd',
};
export function brandPanel(root: HTMLElement, e: Editor, close: () => void) {
  const panel = document.createElement('div');
  panel.className = 'kit-panel';
  panel.innerHTML = `
 <label>My kits<select id="kits"></select></label>
 <div class="kit-preview"><strong></strong><span>Stories in color</span><i></i></div>
 <label>Kit name<input id="kit-name" maxlength="40" placeholder="e.g. Studio Sundays"></label>
 <div class="kit-pair"><label>Heading font<select id="heading-font"></select></label><label>Body font<select id="body-font"></select></label></div>
 <div class="kit-colors"><label>Text<input type="color" id="ink"></label><label>Accent<input type="color" id="accent"></label><label>Background<input type="color" id="paper"></label></div>
 <div class="kit-pair"><button class="outline" id="save-kit">Save kit</button><button id="remove-kit">Delete kit</button></div>
 <small role="status"></small>
 <label class="kit-check"><input type="checkbox">Replace all slide backgrounds</label>
 <button class="primary">Apply to carousel</button>
 <small>Styles unlocked text and stickers across all slides. Undo restores the previous design. Kits are saved in this browser.</small>`;
  root.append(panel);
  const select = (s: string) => panel.querySelector<HTMLSelectElement>(s)!;
  const input = (s: string) => panel.querySelector<HTMLInputElement>(s)!;
  const picker = select('#kits'),
    heading = select('#heading-font'),
    body = select('#body-font');
  const name = input('#kit-name'),
    ink = input('#ink'),
    accent = input('#accent'),
    paper = input('#paper');
  const status = panel.querySelector('small')!;
  const remove = panel.querySelector<HTMLButtonElement>('#remove-kit')!;
  const save = panel.querySelector<HTMLButtonElement>('#save-kit')!;
  const preview = panel.querySelector<HTMLElement>('.kit-preview')!;
  for (const f of fonts) {
    heading.add(new Option(f, f));
    body.add(new Option(f, f));
  }
  const current = (): Kit => ({
    name: name.value.trim(),
    heading: heading.value as Typeface,
    body: body.value as Typeface,
    ink: ink.value,
    accent: accent.value,
    paper: paper.value,
  });
  function render() {
    const kit = current();
    preview.style.background = kit.paper;
    preview.style.color = kit.ink;
    preview.style.font = fontSpec(kit.body, 15);
    const title = preview.querySelector('strong')!;
    title.textContent = kit.name || 'Your brand';
    title.style.font = fontSpec(kit.heading, 32);
    preview.querySelector('i')!.style.background = kit.accent;
  }
  let kits: Kit[] = [];
  try {
    kits = readKits(localStorage.getItem(key) ?? '[]');
  } catch {
    status.textContent = 'Could not read saved kits. You can still preview and apply styles.';
    save.disabled = true;
  }
  function load(index: number, imported?: Kit) {
    picker.replaceChildren(new Option('+ New kit', '-1'));
    kits.forEach((kit, i) => picker.add(new Option(kit.name, String(i))));
    picker.value = String(index);
    const kit = imported ?? kits[index] ?? starter;
    name.value = kit.name;
    heading.value = kit.heading;
    body.value = kit.body;
    ink.value = kit.ink;
    accent.value = kit.accent;
    paper.value = kit.paper;
    remove.disabled = index < 0;
    save.textContent = index < 0 ? 'Save kit' : 'Update kit';
    render();
  }
  load(kits.length ? 0 : -1);
  panel.oninput = () => {
    if (!save.disabled) status.textContent = '';
    render();
  };
  picker.onchange = () => load(Number(picker.value));
  function persist(next: Kit[], index: number, message: string) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      status.textContent = 'Unable to save. Check browser storage.';
      return;
    }
    kits = next;
    load(index);
    status.textContent = message;
  }
  if (!window.FoliaGallery) {
    const transfer = document.createElement('div');
    transfer.className = 'kit-pair';
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = '.json,application/json';
    file.hidden = true;
    file.onchange = async () => {
      const selected = file.files?.[0];
      file.value = '';
      if (!selected) return;
      try {
        if (selected.size > 8192) throw Error();
        const imported = readKits(await selected.text());
        if (imported.length !== 1) throw Error();
        load(-1, imported[0]);
        status.textContent = 'Preview loaded. Save kit to keep it here.';
      } catch {
        status.textContent = 'Choose a valid Folia kit JSON file.';
      }
    };
    transfer.append(
      button('Export kit', 'Download', () => {
        const kit = current();
        if (!kit.name) {
          status.textContent = 'Enter a kit name.';
          name.focus();
          return;
        }
        download(new Blob([JSON.stringify([kit])], { type: 'application/json' }), 'folia-kit.json');
      }),
      button('Import kit', 'FilePlus2', () => file.click()),
      file,
    );
    status.before(transfer);
  }
  save.onclick = () => {
    const kit = current(),
      index = Number(picker.value);
    if (!kit.name) {
      status.textContent = 'Enter a kit name.';
      name.focus();
      return;
    }
    if (kits.some((k, i) => i !== index && k.name.toLowerCase() === kit.name.toLowerCase())) {
      status.textContent = 'Choose a different name.';
      return;
    }
    const next = kits.slice(),
      target = index < 0 ? kits.length : index;
    next[target] = kit;
    persist(next, target, 'Kit saved.');
  };
  remove.onclick = () => {
    const index = Number(picker.value);
    if (index >= 0 && confirm('Delete “' + kits[index].name + '” from this browser?'))
      persist(
        kits.filter((_, i) => i !== index),
        -1,
        'Kit deleted.',
      );
  };
  panel.querySelector<HTMLButtonElement>('.primary')!.onclick = () => {
    const background = input('[type=checkbox]').checked;
    if (!background && !e.project.layers.some((l) => !l.locked && l.kind !== 'photo')) {
      status.textContent = 'Add unlocked text or stickers, or select backgrounds.';
      return;
    }
    e.change(() => applyKit(e.project, current(), background));
    close();
    toast('Brand styles applied.');
  };
}
