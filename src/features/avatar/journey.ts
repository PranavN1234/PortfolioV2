import sheet from '../../assets/journey/equip.webp?url';

// Two 27-frame takes share the pickup: one starts at rest, one mid-greeting.
const columns = 9;
const rows = 6;
const length = 27;

export function journeyGesture(surface: HTMLCanvasElement) {
  const context = surface.getContext('2d');
  let frames: HTMLImageElement | undefined;
  let loading = false;
  let last = -1;

  async function prepare() {
    if (loading || frames || !context) return;
    loading = true;
    const image = new Image();
    image.src = sheet;
    try {
      await image.decode();
      surface.width = image.naturalWidth / columns;
      surface.height = image.naturalHeight / rows;
      frames = image;
    } catch {
      // Keep the currently displayed portrait if the departure asset is unavailable.
    } finally {
      loading = false;
    }
  }

  return {
    prepare,
    draw(progress: number, raised: boolean) {
      if (!frames || !context) return;
      const frame = Math.min(length - 1, Math.floor(progress * length)) + (raised ? length : 0);
      if (frame === last) return;
      const { width, height } = surface;
      context.clearRect(0, 0, width, height);
      context.drawImage(frames, (frame % columns) * width, Math.floor(frame / columns) * height,
        width, height, 0, 0, width, height);
      surface.hidden = false;
      last = frame;
    },
    reset() {
      surface.hidden = true;
      last = -1;
    },
  };
}
