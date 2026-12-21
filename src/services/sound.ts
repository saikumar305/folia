import { AudioBufferSink, type Input } from 'mediabunny';
import type { Project } from '../core/model.ts';
import type { Timeline } from '../core/timeline.ts';

export const sampleRate = 48000;

// Decode just the requested interval when the device exposes an audio decoder.
export async function soundtrack(
  p: Project,
  scene: Timeline,
  inputs: Input[],
  signal: AbortSignal,
) {
  const context = new OfflineAudioContext(2, Math.ceil(scene.duration * sampleRate), sampleRate);
  let tracks = 0;
  const bus = context.createGain();
  bus.connect(context.destination);
  function schedule(
    buffer: AudioBuffer,
    at: number,
    offset: number,
    length: number,
    volume = 1,
    loop = false,
  ) {
    if (length <= 0) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(bus);
    source.start(at, offset, length);
  }
  for (const [index, item] of scene.clips.entries()) {
    if (item.layer.muted) continue;
    const track = await inputs[index].getPrimaryAudioTrack();
    if (!track) continue;
    tracks++;
    if (await track.canDecode()) {
      const sink = new AudioBufferSink(track);
      for await (const part of sink.buffers(item.start, item.end)) {
        signal.throwIfAborted();
        const start = Math.max(part.timestamp, item.start);
        const stop = Math.min(item.end, part.timestamp + part.buffer.duration);
        schedule(part.buffer, start - item.start, start - part.timestamp, stop - start);
      }
    } else {
      const pcm = await context.decodeAudioData(await item.clip.file.arrayBuffer());
      schedule(pcm, 0, item.start, item.seconds);
    }
  }
  if (p.music && p.music.volume > 0) {
    const music = await context.decodeAudioData(await p.music.file.arrayBuffer());
    schedule(music, 0, 0, scene.duration, p.music.volume, true);
    tracks++;
  }
  if (!tracks) return null;
  bus.gain.value = 1 / Math.sqrt(tracks);
  return context.startRendering();
}
