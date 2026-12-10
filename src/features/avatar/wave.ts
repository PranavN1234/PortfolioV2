import framesUrl from '../../assets/home/wave.webp?url';

// The Blender wave has 60 frames at 24 fps, arranged left to right in six rows.
const columns = 10;
const rows = 6;
const frameCount = columns * rows;

export async function loadWave(canvas: HTMLCanvasElement) {
  const frames = new Image();
  frames.src = framesUrl;
  await frames.decode();
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Portrait canvas unavailable');
  const width = canvas.width = frames.naturalWidth / columns;
  const height = canvas.height = frames.naturalHeight / rows;
  let animation = 0;

  function stop() {
    cancelAnimationFrame(animation);
  }

  return {
    stop,
    play(onFrame: (position: number) => void, onComplete: () => void) {
      stop();
      const start = performance.now();
      let previous = -1;
      function draw(now: number) {
        const frame = Math.max(0, Math.floor((now - start) * 24 / 1000));
        if (frame >= frameCount) {
          onComplete();
          return;
        }
        if (frame !== previous) {
          previous = frame;
          const x = (frame % columns) * width;
          const y = Math.floor(frame / columns) * height;
          context!.clearRect(0, 0, width, height);
          context!.drawImage(frames, x, y, width, height, 0, 0, width, height);
          onFrame(1 + Math.floor(frame / 3));
        }
        animation = requestAnimationFrame(draw);
      }
      draw(start);
    },
  };
}
