import type { Photo } from '../core/model.ts';
import { trim, MAX_AUDIO_BYTES, MAX_SECONDS } from '../core/timeline.ts';
import type { Editor } from '../editor/editor.ts';
import type { Clip } from '../services/images.ts';
import { button, get, toast } from './dom.ts';
import { detach } from '../services/video.ts';

function range(
  panel: HTMLElement,
  label: string,
  min: number,
  max: number,
  value: number,
  update: (n: number) => void,
  commit: () => void,
  step = 0.1,
) {
  const row = document.createElement('label');
  row.className = 'field';
  const output = document.createElement('output');
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = String(min);
  slider.max = String(max);
  slider.step = String(step);
  slider.value = String(value);
  output.textContent = slider.value;
  slider.oninput = () => {
    output.textContent = slider.value;
    update(+slider.value);
  };
  slider.onchange = commit;
  row.append(label, slider, output);
  panel.append(row);
}

export function musicControls(panel: HTMLElement, e: Editor) {
  const music = e.project.music;
  const picker = get<HTMLInputElement>('music');
  picker.onchange = () => {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    if (file.size > MAX_AUDIO_BYTES) {
      toast('Music file is too large (max 50 MB).');
      return;
    }
    e.change(
      () => (e.project.music = { file, id: crypto.randomUUID(), name: file.name, volume: 0.35 }),
    );
  };
  if (!music) {
    panel.append(button('Add music', 'Music', () => picker.click()));
    return;
  }
  if (music.file.size > MAX_AUDIO_BYTES) {
    const warn = document.createElement('p');
    warn.textContent =
      'Saved soundtrack exceeds 50 MB (kept untouched). Replace or remove it, or set Music % to 0 to export without music.';
    panel.append(
      warn,
      button('Replace music', 'Music', () => picker.click()),
    );
  }
  panel.append(button('Remove ' + music.name, 'X', () => e.change(() => delete e.project.music)));
  range(
    panel,
    'Music %',
    0,
    100,
    music.volume * 100,
    (n) => {
      e.begin();
      music.volume = n / 100;
    },
    () => e.commit(),
    1,
  );
  const note = document.createElement('p');
  note.textContent = 'Music starts on each slide. Still slides become 5-second videos.';
  panel.append(note);
}

export function clipControls(panel: HTMLElement, e: Editor, layer: Photo, clip: Clip) {
  const video = document.createElement('video');
  video.preload = 'auto';
  video.src = URL.createObjectURL(clip.file);
  video.controls = true;
  video.playsInline = true;
  video.muted = !!layer.muted;
  const times = trim(layer, clip.duration);
  video.currentTime = times.start;
  video.ontimeupdate = () => {
    if (!video.paused && video.currentTime >= trim(layer, clip.duration).end) {
      video.pause();
      video.currentTime = trim(layer, clip.duration).start;
    }
  };
  const observer = new MutationObserver(() => {
    if (!video.isConnected) {
      observer.disconnect();
      detach(video);
    }
  });
  observer.observe(panel, { childList: true });
  panel.append(video);
  const note = document.createElement('p');
  note.textContent =
    'Trim in seconds · ' + times.seconds.toFixed(1) + 's selected · ' + MAX_SECONDS + 's max';
  panel.append(note);
  range(
    panel,
    'Start',
    0,
    Math.max(0, clip.duration - 0.1),
    times.start,
    (n) => {
      e.begin();
      layer.start = n;
      layer.end = Math.min(clip.duration, n + times.seconds);
      video.pause();
      video.currentTime = n;
    },
    () => e.commit(),
  );
  range(
    panel,
    'End',
    Math.min(clip.duration, times.start + 0.1),
    Math.min(clip.duration, times.start + MAX_SECONDS),
    times.end,
    (n) => {
      e.begin();
      layer.end = n;
      video.pause();
      video.currentTime = Math.max(times.start, n - 0.04);
    },
    () => e.commit(),
  );
  panel.append(
    button(layer.muted ? 'Unmute clip' : 'Mute clip', layer.muted ? 'VolumeX' : 'Volume2', () =>
      e.change(() => (layer.muted = !layer.muted)),
    ),
  );
}
