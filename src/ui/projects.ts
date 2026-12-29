import { button, toast } from './dom.ts';
import { activeKey, activate, draftNames } from '../services/draft.ts';
import type { Editor } from '../editor/editor.ts';

const names = draftNames().catch(() => [] as string[]);
export function projectButtons(panel: HTMLElement, e: Editor) {
  const section = document.createElement('div');
  section.hidden = true;
  const heading = document.createElement('h3');
  heading.textContent = 'Projects';
  const group = document.createElement('div');
  group.className = 'draft-actions';
  section.append(heading, group);
  panel.append(section);
  const busy = document.createElement('dialog');
  busy.oncancel = (event) => event.preventDefault();
  async function run(key: string) {
    busy.textContent = 'Opening local draft…';
    document.body.append(busy);
    busy.showModal();
    try {
      // Wait for pending edits before switching the editor to a different database key.
      await e.finishDraft();
      activate(key);
    } catch (error) {
      busy.close();
      busy.remove();
      toast(error instanceof Error ? error.message : 'Could not open this draft.');
    }
  }
  void names.then((keys) => {
    if (!section.isConnected) return;
    for (const key of ['current', ...keys]) {
      if (key === activeKey) continue;
      const title = key === 'current' ? 'Original draft' : key.slice('import:'.length);
      group.append(button('Open ' + title, 'Layers', () => void run(key)));
    }
    section.hidden = group.childElementCount === 0;
  });
}
