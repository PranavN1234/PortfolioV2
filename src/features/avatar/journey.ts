import sheet from '../../assets/journey/equip.webp?url';

// B05 grasp, lift, shoulder adjustment, release. Reverse the same samples on the way home.
export function journeyGesture(surface: HTMLCanvasElement) {
  const context = surface.getContext('2d');
  let frames: HTMLImageElement | undefined;
  let loading = false;
  let last = -1;
  let position = 0;
  let disposed = false;

  function draw(progress: number) {
    position = progress;
    surface.hidden = progress <= 0 || progress >= 1 || !frames;
    if (surface.hidden || !context || !frames) return;
    // The first backpack sample has more space around the figure than the Home still.
    // Match its framing while fading in, then relax the crop before docking.
    const handoff = Math.min(1, progress / .16);
    surface.parentElement!.style.setProperty('--equip-opacity', String(handoff));
    surface.style.scale = String(1 + .13 * (1 - handoff));
    const frame = Math.min(25, Math.floor(Math.max(0, progress - .08) * 34));
    if (frame === last) return;
    const { width, height } = surface;
    context.clearRect(0, 0, width, height);
    context.drawImage(
      frames,
      (frame % 13) * width,
      Math.floor(frame / 13) * height,
      width,
      height,
      0,
      0,
      width,
      height,
    );
    last = frame;
  }

  async function prepare() {
    if (loading || frames || !context || disposed) return;
    loading = true;
    const image = new Image();
    image.src = sheet;
    try {
      await image.decode();
      if (disposed) return;
      surface.width = image.naturalWidth / 13;
      surface.height = image.naturalHeight / 2;
      frames = image;
      draw(position);
    } catch {
      // The Home still carries the transition if the sheet cannot be decoded.
    }
  }
  return {
    draw,
    prepare,
    dispose() {
      disposed = true;
    },
  };
}
