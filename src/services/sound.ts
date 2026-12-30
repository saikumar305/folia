import { AudioBufferSink, type Input } from 'mediabunny';
import type { Project } from '../core/model.ts';
import { MAX_AUDIO_BYTES, type Timeline } from '../core/timeline.ts';

export const sampleRate = 48000;

export function clipPlayback(bufferDuration: number, offset: number, length: number, loop = false) {
  if (length <= 0 || bufferDuration <= 0 || !Number.isFinite(offset) || !Number.isFinite(length))
    return null;
  if (loop)
    return { offset: ((offset % bufferDuration) + bufferDuration) % bufferDuration, length };
  const start = Math.max(0, offset);
  if (start >= bufferDuration) return null;
  const playable = Math.min(length, bufferDuration - start);
  return playable > 0 ? { offset: start, length: playable } : null;
}

// Decode just the requested interval when the device exposes an audio decoder.
export async function soundtrack(
  p: Project,
  scene: Timeline,
  inputs: Input[],
  signal: AbortSignal,
  musicCache?: Map<Blob, Promise<AudioBuffer>>,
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
    const window = clipPlayback(buffer.duration, offset, length, loop);
    if (!window) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(bus);
    source.start(at, window.offset, window.length);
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
    const file = p.music.file;
    if (file.size > MAX_AUDIO_BYTES) throw Error('Music file is too large (max 50 MB).');
    let decoded = musicCache?.get(file);
    if (!decoded) {
      decoded = file.arrayBuffer().then((data) => context.decodeAudioData(data));
      musicCache?.set(file, decoded);
      decoded.catch(() => musicCache?.delete(file));
    }
    const music = await decoded;
    schedule(music, 0, 0, scene.duration, p.music.volume, true);
    tracks++;
  }
  if (!tracks) return null;
  bus.gain.value = 1 / Math.sqrt(tracks);
  return context.startRendering();
}
