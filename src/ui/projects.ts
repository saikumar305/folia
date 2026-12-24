import { button, toast } from './dom.ts';
import { activeKey, activate, draftNames, save } from '../services/draft.ts';
import { download } from '../services/export.ts';
import { saveNativeDraft } from '../services/native-draft.ts';
import { exportProjectZip, openProject } from '../services/project-file.ts';
import type { Editor } from '../editor/editor.ts';

const names = draftNames().catch(() => [] as string[]);
let saving = false;
export function projectButtons(panel: HTMLElement, e: Editor) {
  const group = document.createElement('div');
  group.style.cssText = 'display:grid;gap:6px';
  panel.append(group);
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/zip,.zip,.folia';
  input.hidden = true;
  const open = button('Open draft ZIP', 'FilePlus2', () => input.click());
  const saveZip = button('Save draft ZIP', 'Download', async () => {
    if (saving) return;
    saving = true;
    saveZip.disabled = true;
    const progress = document.createElement('dialog');
    progress.textContent = 'Preparing editable draft…';
    progress.oncancel = (event) => event.preventDefault();
    document.body.append(progress);
    progress.showModal();
    try {
      const { zip, name, omittedMusic } = await exportProjectZip(
        e.project,
        e.images,
        e.missingMedia,
      );
      if (window.FoliaDraft) {
        progress.textContent = 'Choose where to save your draft.';
        if (!(await saveNativeDraft(window.FoliaDraft, zip, name))) return;
      } else if (window.FoliaGallery) {
        throw Error('Update Folia to save editable drafts on Android.');
      } else download(zip, name);
      toast(omittedMusic ? 'Draft saved. Background music is not included.' : 'Draft saved.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not save draft ZIP.');
    } finally {
      progress.close();
      progress.remove();
      saving = false;
      saveZip.disabled = false;
    }
  });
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
  group.append(saveZip, open, input);
  void names.then((keys) => {
    if (!group.isConnected) return;
    for (const key of ['current', ...keys]) {
      if (key === activeKey) continue;
      const title = key === 'current' ? 'Original draft' : key.slice('import:'.length);
      group.append(button('Open ' + title, 'Layers', () => void run(async () => key)));
    }
  });
}
