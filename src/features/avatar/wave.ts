import framesUrl from '../../assets/home/wave.webp?url';
import { wave } from './waveLayout';

export async function loadWaveSheet() {
  const frames = new Image();
  frames.src = framesUrl;
  await frames.decode();
  return frames;
}

export async function loadWave(canvas: HTMLCanvasElement) {
  return spritePlayer(canvas, await loadWaveSheet(), wave);
}

export function spritePlayer(canvas: HTMLCanvasElement, frames: HTMLImageElement,
  { cols, rows, frames: frameCount, duration }: typeof wave) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Portrait canvas unavailable');
  const width = canvas.width = frames.naturalWidth / cols;
  const height = canvas.height = frames.naturalHeight / rows;
  let animation = 0;

  function stop() {
    cancelAnimationFrame(animation);
  }

  function seek(frame: number) {
    const x = ((frame - 1) % cols) * width;
    const y = Math.floor((frame - 1) / cols) * height;
    context!.clearRect(0, 0, width, height);
    context!.drawImage(frames, x, y, width, height, 0, 0, width, height);
  }

  return {
    stop,
    seek,
    play(onFrame: (frame: number) => void, onComplete: () => void, first = 1) {
      stop();
      const start = performance.now();
      let previous = 0;
      function draw(now: number) {
        const frame = first + Math.max(0, Math.floor((now - start) * frameCount / duration));
        if (frame > frameCount) {
          onComplete();
          return;
        }
        if (frame !== previous) {
          previous = frame;
          seek(frame);
          onFrame(frame);
        }
        animation = requestAnimationFrame(draw);
      }
      draw(start);
    },
  };
}
