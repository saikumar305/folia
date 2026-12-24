import { timeline } from '../core/timeline.ts';
import type { Project } from '../core/model.ts';
import type { Images } from '../services/images.ts';
import { render, type Frames } from '../editor/render.ts';
import { detach } from '../services/video.ts';
import { button } from './dom.ts';

export function playback(p: Project, images: Images, viewport: HTMLElement) {
  const play = button('Play slide', 'Play', () => (playing ? pause() : start()));
  const label = document.createElement('span');
  const row = document.createElement('div');
  row.className = 'row controls';
  row.append(play, label);
  let position = 0;
  let page = -1,
    playing = false,
    frame = 0;
  let players: HTMLMediaElement[] = [];
  let duration = 0;
  let frames: Frames = new Map();
  let draw = () => {};
  function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    players.forEach((player) => player.pause());
    play.textContent = position > 0 ? 'Resume' : 'Play slide';
    play.setAttribute('aria-label', play.textContent);
  }
  function stop() {
    pause();
    players.forEach(detach);
    players = [];
    frames.clear();
  }
  async function start() {
    const current = page;
    const scene = timeline(p, images, page);
    const offset = position;
    if (!offset) players.forEach((player, i) => (player.currentTime = scene.clips[i]?.start ?? 0));
    playing = true;
    play.textContent = 'Pause';
    play.setAttribute('aria-label', 'Pause');
    try {
      await Promise.all(
        players.map((player, i) =>
          offset >= (scene.clips[i]?.seconds ?? duration) ? undefined : player.play(),
        ),
      );
      if (current !== page || !playing) return;
      const began = performance.now();
      function tick() {
        const elapsed = offset + (performance.now() - began) / 1000;
        position = elapsed >= duration ? 0 : elapsed;
        scene.clips.forEach((clip, i) => {
          if (elapsed >= clip.seconds) players[i].pause();
        });
        draw();
        label.textContent =
          Math.min(elapsed, duration).toFixed(1) + ' / ' + duration.toFixed(1) + ' s';
        if (elapsed >= duration) pause();
        else frame = requestAnimationFrame(tick);
      }
      tick();
    } catch {
      if (current === page && playing) {
        pause();
        label.textContent = 'Playback unavailable';
      }
    }
  }
  function select(index: number) {
    if (index === page) return;
    stop();
    position = 0;
    page = index;
    const scene = timeline(p, images, index);
    row.hidden = !scene.duration;
    duration = scene.duration;
    label.textContent = duration.toFixed(1) + ' s';
    frames = new Map();
    const tile = viewport.children[index] as HTMLCanvasElement;
    draw = () => render(tile, p, images, index, frames, position);
    for (const item of scene.clips) {
      const v = document.createElement('video');
      v.playsInline = true;
      v.preload = 'auto';
      v.muted = !!item.layer.muted;
      v.onloadeddata = () => {
        if (page === index) {
          frames.set(item.layer, v);
          draw();
        }
      };
      v.onseeked = () => {
        if (page === index) draw();
      };
      v.src = URL.createObjectURL(item.clip.file);
      v.currentTime = item.start;
      players.push(v);
    }
    if (p.music) {
      const music = new Audio(URL.createObjectURL(p.music.file));
      music.loop = true;
      music.volume = p.music.volume;
      players.push(music);
    }
  }
  return {
    row,
    select,
    stop: () => {
      page = -1;
      stop();
    },
  };
}
