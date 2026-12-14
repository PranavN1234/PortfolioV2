import sheet from '../../assets/journey/equip.webp?url';

// Finish the dissolve before the hand reaches for the backpack.
export const handoffStart = .035;
export const handoffEnd = .105;

// Land when the last backpack frame is reached, even if the visitor
// stops scrolling before the Journey heading touches the sticky header.
const liftStart = .08;
const framesPerScroll = 34;
export const backpackReady = liftStart + 25 / framesPerScroll;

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
    // Match both the hairline and waistband, not just the overall height.
    // In a 500px frame they span y=35..453 on Home and 91..440 on Journey.
    const handoff = Math.min(1, Math.max(0, (progress - handoffStart) / (handoffEnd - handoffStart)));
    const crop = Math.min(1, Math.max(0, (.24 - progress) / (.24 - handoffEnd)));
    const scale = 1 + .198 * Math.max(0, 1 - progress / .2);
    const style = surface.parentElement!.style;
    style.setProperty('--equip-opacity', String(handoff));
    style.setProperty('--home-follow', String(Math.max(0, 1 - progress / handoffStart)));
    style.setProperty('--home-crop', String(scale / 1.198));
    surface.style.scale = String(scale);
    surface.style.transform = `translateY(${4.14 * crop}%)`;
    surface.style.clipPath = `inset(0 0 ${4.14 * crop}%)`;
    const frame = Math.min(25, Math.floor(Math.max(0, progress - liftStart) * framesPerScroll));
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
