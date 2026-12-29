import { button, toast } from './dom.ts';
import { activeKey, activate, draftNames, save } from '../services/draft.ts';
import { openProject } from '../services/project-file.ts';
import type { Editor } from '../editor/editor.ts';

const names = draftNames().catch(() => [] as string[]);
export function projectButtons(panel: HTMLElement, e: Editor) {
  const heading = document.createElement('h3');
  heading.textContent = 'Projects';
  const group = document.createElement('div');
  group.className = 'draft-actions';
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/zip,.zip,.folia';
  input.hidden = true;
  const legacyOpen = button('Import legacy backup', 'FilePlus2', () => input.click());
  legacyOpen.title = 'Reopen an older .folia.zip backup into local drafts';
  group.append(legacyOpen, input);
  panel.append(heading, group);
  const busy = document.createElement('dialog');
  busy.oncancel = (event) => event.preventDefault();
  async function run(task: () => Promise<string>) {
    busy.textContent = 'Opening local draft…';
    document.body.append(busy);
    busy.showModal();
    try {
      // Wait for pending edits before switching the editor to a different database key.
      await e.finishDraft();
      activate(await task());
    } catch (error) {
      busy.close();
      busy.remove();
      toast(error instanceof Error ? error.message : 'Could not open this draft.');
    }
  }
  input.onchange = () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    void run(async () => {
      const { project, images } = await openProject(file);
      const keys = await draftNames();
      const base = 'import:' + project.title;
      let key = base;
      for (let n = 2; keys.includes(key); n++) key = base + ' (' + n + ')';
      await save(project, images, key);
      return key;
    });
  };
  void names.then((keys) => {
    if (!group.isConnected) return;
    for (const key of ['current', ...keys]) {
      if (key === activeKey) continue;
      const title = key === 'current' ? 'Original draft' : key.slice('import:'.length);
      group.append(button('Open ' + title, 'Layers', () => void run(async () => key)));
    }
  });
}
