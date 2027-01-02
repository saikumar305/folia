import { backupProject } from '../services/backup.ts';
import { download } from '../services/export.ts';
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
  if (!window.FoliaGallery) {
    group.append(
      button('Save project backup', 'Download', () => {
        try {
          if (e.missingMedia) throw Error('Restore missing media before saving a backup.');
          download(backupProject(e.project, e.images), e.project.title + '.folia');
        } catch (error) {
          toast(error instanceof Error ? error.message : 'Could not save this project.');
        }
      }),
    );
  }
  const openBackup = button('Import backup', 'FilePlus2', () => input.click());
  openBackup.title = 'Open a .folia or older .folia.zip file as a new draft';
  group.append(openBackup, input);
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
