import backpackSheet from '../../assets/journey/equip.webp?url';
import backpackStill from '../../assets/journey/hold.webp?url';
import glassesSheet from '../../assets/publications/glasses.webp?url';
import glassesStill from '../../assets/publications/glasses-still.webp?url';

const clips = {
  backpack: { sheet: backpackSheet, still: backpackStill, cols: 13, rows: 2, frames: 26, duration: 1150 },
  glasses: { sheet: glassesSheet, still: glassesStill, cols: 5, rows: 5, frames: 25, duration: 2000 },
};
type Pose = keyof typeof clips;

// The two strips meet at the same neutral Blender pose. Moving along this
// timeline also unwinds an interrupted gesture from its current visible frame.
export function cataloguePortrait(dock: HTMLElement) {
  const canvas = dock.querySelector('canvas')!;
  const still = dock.querySelector('img')!;
  const context = canvas.getContext('2d');
  const sheets = new Map<Pose, Promise<HTMLImageElement>>();
  let position = -1; // Backpack at -1, neutral at 0, glasses at 1.
  let target: Pose | null = null;
  let lastReduced = false;
  let revision = 0;
  let raf = 0;

  function imageFor(pose: Pose) {
    if (!sheets.has(pose)) {
      const image = new Image();
      image.src = clips[pose].sheet;
      sheets.set(pose, image.decode().then(() => image));
    }
    return sheets.get(pose)!;
  }

  function hold(pose: Pose) {
    position = pose === 'glasses' ? 1 : -1;
    still.src = clips[pose].still;
    still.hidden = false;
    canvas.hidden = true;
  }

  async function show(pose: Pose | null, reduced: boolean, initial: boolean) {
    if (pose === target && !initial && reduced === lastReduced) return;
    lastReduced = reduced;
    const id = ++revision;
    cancelAnimationFrame(raf);
    const previous = target;
    target = pose;
    dock.hidden = !pose;
    if (!pose) return;
    if (initial || reduced || !context || (!previous && pose === 'backpack')) {
      hold(pose);
      return;
    }
    if (!previous) position = 0;
    const end = pose === 'glasses' ? 1 : -1;
    try {
      const from = position < 0 ? 'backpack' : position > 0 ? 'glasses' : pose;
      const [outgoing, incoming] = await Promise.all([imageFor(from), imageFor(pose)]);
      if (id !== revision) return;
      let last = performance.now();
      function tick(now: number) {
        const direction = Math.sign(end - position);
        const phase = position === 0 ? pose! : position < 0 ? 'backpack' : 'glasses';
        const clip = clips[phase];
        const delta = Math.min(80, now - last) / clip.duration;
        last = now;
        let next = position + direction * delta;
        if (position * next < 0) next = 0;
        position = Math.max(-1, Math.min(1, next));
        const image = phase === from ? outgoing : incoming;
        const w = image.naturalWidth / clip.cols, h = image.naturalHeight / clip.rows;
        const frame = Math.round(Math.abs(position) * (clip.frames - 1));
        context!.clearRect(0, 0, canvas.width, canvas.height);
        context!.drawImage(image, frame % clip.cols * w, Math.floor(frame / clip.cols) * h, w, h, 0, 0, canvas.width, canvas.height);
        still.hidden = true;
        canvas.hidden = false;
        if (position === end) hold(pose!);
        else raf = requestAnimationFrame(tick);
      }
      raf = requestAnimationFrame(tick);
    } catch {
      if (id === revision) hold(pose);
    }
  }
  return { show, dispose() { ++revision; cancelAnimationFrame(raf); dock.hidden = true; } };
}
