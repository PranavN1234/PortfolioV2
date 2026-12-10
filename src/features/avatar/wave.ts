import framesUrl from '../../assets/home/wave.webp?url';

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
  let current = -1;

  function stop() {
    cancelAnimationFrame(animation);
    current = -1;
  }

  function draw(frame: number) {
    if (frame === current) return;
    current = frame;
    context!.clearRect(0, 0, width, height);
    context!.drawImage(frames, (frame % columns) * width, Math.floor(frame / columns) * height,
      width, height, 0, 0, width, height);
  }

  return {
    stop,
    handoff() {
      if (current < 0) return;
      cancelAnimationFrame(animation);
      const start = current;
      // These poses match the first Blender sample of each backpack take.
      const raised = start >= 5 && start < 47;
      const target = raised ? 24 : start < 5 ? 0 : 59;
      const duration = Math.abs(target - start) * 10;
      return {
        raised, duration,
        draw(elapsed: number) {
          const progress = duration ? Math.min(1, elapsed / duration) : 1;
          draw(Math.round(start + (target - start) * progress));
        },
      };
    },
    play(onFrame: (position: number) => void, onComplete: () => void) {
      stop();
      const start = performance.now();
      function tick(now: number) {
        const frame = Math.floor((now - start) * 24 / 1000);
        if (frame >= frameCount) {
          stop();
          onComplete();
          return;
        }
        if (frame !== current) {
          draw(frame);
          onFrame(1 + Math.floor(frame / 3));
        }
        animation = requestAnimationFrame(tick);
      }
      tick(start);
    },
  };
}
