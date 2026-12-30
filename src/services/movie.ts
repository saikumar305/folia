import {
  AudioBufferSource,
  BlobSource,
  BufferTarget,
  CanvasSink,
  CanvasSource,
  Input,
  MP4,
  QTFF,
  WEBM,
  MATROSKA,
  Mp4OutputFormat,
  Output,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny';
import { FPS, type Timeline } from '../core/timeline.ts';
import { WIDTH, height, type Project } from '../core/model.ts';
import { render, type Frames } from '../editor/render.ts';
import { canvas, type Images } from './images.ts';
import { soundtrack, sampleRate } from './sound.ts';

async function chooseSize(p: Project) {
  for (const width of [WIDTH, 720]) {
    const h = Math.round((height(p) * width) / WIDTH);
    const bitrate = width === WIDTH ? 5_000_000 : 3_000_000;
    if (await canEncodeVideo('avc', { width, height: h, frameRate: FPS, bitrate }))
      return { width, h, bitrate };
  }
  throw Error('H.264 encoding unavailable. Update Chrome or Android System WebView.');
}

async function framesFor(input: Input, item: Timeline['clips'][number]) {
  const track = await input.getPrimaryVideoTrack();
  if (!track || !(await track.canDecode()))
    throw Error('Cannot decode this clip. Try an H.264 MP4.');
  const origin = Math.max(0, await track.getFirstTimestamp());
  const sink = new CanvasSink(track, {
    poolSize: 3,
    width: Math.min(
      1920,
      await track.getDisplayWidth(),
      Math.ceil((1920 * (await track.getDisplayWidth())) / (await track.getDisplayHeight())),
    ),
  });
  const times = Array.from({ length: Math.ceil(item.seconds * FPS) }, (_, n) =>
    Math.max(origin, item.start + n / FPS),
  );
  return sink.canvasesAtTimestamps(times);
}

export async function movie(
  p: Project,
  images: Images,
  slide: number,
  scene: Timeline,
  progress: (fraction: number) => void,
  signal: AbortSignal,
  musicCache?: Map<Blob, Promise<AudioBuffer>>,
) {
  const { width, h, bitrate } = await chooseSize(p);
  const tile = canvas(width, h);
  const inputs = scene.clips.map(
    (c) => new Input({ source: new BlobSource(c.clip.file), formats: [MP4, QTFF, WEBM, MATROSKA] }),
  );
  const target = new BufferTarget();
  const output = new Output({ target, format: new Mp4OutputFormat({ fastStart: 'in-memory' }) });
  const source = new CanvasSource(tile, { codec: 'avc', bitrate, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS });
  try {
    const pcm = await soundtrack(p, scene, inputs, signal, musicCache).catch((error) => {
      if (signal.aborted || (error instanceof Error && error.message.includes('too large')))
        throw error;
      throw Error('Audio could not be decoded. Try muting the clip or removing music.');
    });
    let audio: AudioBufferSource | undefined;
    if (pcm) {
      if (!(await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate, bitrate: 128000 }))) {
        const { registerAacEncoder } = await import('@mediabunny/aac-encoder');
        registerAacEncoder();
      }
      audio = new AudioBufferSource({ codec: 'aac', bitrate: 128000 });
      output.addAudioTrack(audio);
    }
    const readers = await Promise.all(inputs.map((input, i) => framesFor(input, scene.clips[i])));
    signal.throwIfAborted();
    await output.start();
    if (audio && pcm) {
      await audio.add(pcm);
      audio.close();
    }
    const count = Math.ceil(scene.duration * FPS);
    const frames: Frames = new Map();
    for (let n = 0; n < count; n++) {
      signal.throwIfAborted();
      for (const [i, reader] of readers.entries()) {
        const layer = scene.clips[i].layer;
        const next = await reader.next();
        if (next.value) frames.set(layer, next.value.canvas);
        if (!frames.has(layer)) throw Error('Could not read the first video frame.');
      }
      // Shorter clips hold their last decoded frame while the other layers continue.
      render(tile, p, images, slide, frames, n / FPS);
      await source.add(n / FPS, 1 / FPS);
      if (n % 4 === 0) progress((n + 1) / count);
    }
    source.close();
    await output.finalize();
    return new Blob([target.buffer!], { type: 'video/mp4' });
  } finally {
    if (output.state === 'started') await output.cancel().catch(() => {});
    inputs.forEach((input) => input.dispose());
    tile.width = tile.height = 1;
  }
}
