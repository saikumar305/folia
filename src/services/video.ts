import { canvas, type Poster } from './images.ts';

export const MAX_VIDEO_BYTES = 512 * 1024 * 1024;
export async function importVideo(file: File): Promise<Poster> {
  if (file.size > MAX_VIDEO_BYTES) throw Error('Video is too large (max 512 MB).');
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Clip did not load')), 20000);
      video.onloadeddata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(Error('Unsupported video'));
      };
      video.src = url;
    });
    if (!video.videoWidth || !Number.isFinite(video.duration) || video.duration <= 0)
      throw Error('Invalid clip');
    const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
    const thumb = canvas(
      Math.round(video.videoWidth * scale),
      Math.round(video.videoHeight * scale),
    );
    thumb.getContext('2d')!.drawImage(video, 0, 0, thumb.width, thumb.height);
    const poster = new Image();
    poster.src = thumb.toDataURL('image/jpeg', 0.9);
    await poster.decode();
    return Object.assign(poster, { clip: { file, duration: video.duration } });
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

export function detach(player: HTMLMediaElement) {
  player.pause();
  URL.revokeObjectURL(player.src);
  player.removeAttribute('src');
  player.load();
}
