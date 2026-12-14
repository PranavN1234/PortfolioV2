import type { Tracking } from './tracking';
import backpackSheet from '../../assets/journey/equip.webp?url';
import backpackStill from '../../assets/journey/hold.webp?url';
import glassesSheet from '../../../.astro/portrait/glasses.webp?url';
import glassesStill from '../../../.astro/portrait/glasses-still.webp?url';
import headphonesSheet from '../../../.astro/portrait/headphones.webp?url';
import headphonesStill from '../../../.astro/portrait/headphones-still.webp?url';
import chefSheet from '../../../.astro/portrait/chef-hat.webp?url';
import chefStill from '../../../.astro/portrait/chef-hat-still.webp?url';
import phoneSheet from '../../../.astro/portrait/phone.webp?url';
import phoneStill from '../../../.astro/portrait/phone-still.webp?url';

export const clips = {
  backpack: { sheet: backpackSheet, still: backpackStill, cols: 13, rows: 2, frames: 26, duration: 1150 },
  glasses: { sheet: glassesSheet, still: glassesStill, cols: 5, rows: 5, frames: 25, duration: 2000 },
  headphones: { sheet: headphonesSheet, still: headphonesStill, cols: 5, rows: 5, frames: 25, duration: 2000 },
  chef: { sheet: chefSheet, still: chefStill, cols: 5, rows: 5, frames: 25, duration: 2000 },
  phone: { sheet: phoneSheet, still: phoneStill, cols: 5, rows: 5, frames: 25, duration: 4000 / 3 },
};
type Pose = keyof typeof clips;

// The Engineering inspector uses the source timing. Stage changes play
// faster because a full swap can require two consecutive clips.
const transitionDurationScale = .45;

// Each strip starts at the same neutral pose. Track the visible accessory
// separately from the destination so interrupted changes reverse in place.
export function cataloguePortrait(dock: HTMLElement, tracking: Tracking, onHold: () => void) {
  const canvas = dock.querySelector('canvas')!;
  const still = dock.querySelector('img')!;
  const context = canvas.getContext('2d');
  const sheets = new Map<Pose, Promise<HTMLImageElement>>();
  let visible: Pose = 'backpack';
  let progress = 0;
  let target: Pose | null = null;
  let lastReduced = false;
  let revision = 0;
  let raf = 0;

  function settled() {
    return !lastReduced && visible === target && progress === 1;
  }

  function imageFor(pose: Pose) {
    if (!sheets.has(pose)) {
      const image = new Image();
      image.src = clips[pose].sheet;
      sheets.set(pose, image.decode().then(() => image));
    }
    return sheets.get(pose)!;
  }

  function hold(pose: Pose) {
    visible = pose;
    progress = 1;
    tracking.place(lastReduced ? null : pose);
    still.src = clips[pose].still;
    still.hidden = false;
    canvas.hidden = true;
    onHold();
  }

  async function show(pose: Pose | null, reduced: boolean, initial: boolean) {
    if (pose === target && !initial && reduced === lastReduced) return;
    lastReduced = reduced;
    const id = ++revision;
    cancelAnimationFrame(raf);
    tracking.place(null);
    const previous = target;
    target = pose;
    dock.hidden = !pose;
    if (!pose) {
      progress = 0;
      return;
    }
    if (initial || reduced || !context || (!previous && pose === 'backpack')
      || (visible === pose && progress === 1)) {
      hold(pose);
      return;
    }
    if (progress === 0) visible = pose;
    try {
      const from = visible;
      const [outgoing, incoming] = await Promise.all([imageFor(from), imageFor(pose)]);
      if (id !== revision) return;
      let last = performance.now();
      function tick(now: number) {
        if (progress === 0) visible = pose!;
        const clip = clips[visible];
        const delta = Math.min(80, Math.max(0, now - last)) / (clip.duration * transitionDurationScale);
        last = now;
        progress = visible === pose ? Math.min(1, progress + delta) : Math.max(0, progress - delta);
        const image = visible === from ? outgoing : incoming;
        const w = image.naturalWidth / clip.cols, h = image.naturalHeight / clip.rows;
        const frame = Math.round(progress * (clip.frames - 1));
        context!.clearRect(0, 0, canvas.width, canvas.height);
        context!.drawImage(image, frame % clip.cols * w, Math.floor(frame / clip.cols) * h, w, h, 0, 0, canvas.width, canvas.height);
        still.hidden = true;
        canvas.hidden = false;
        if (progress === 1 && visible === pose) hold(pose);
        else raf = requestAnimationFrame(tick);
      }
      raf = requestAnimationFrame(tick);
    } catch {
      if (id === revision) hold(pose);
    }
  }
  return {
    show, settled,
    dispose() {
      ++revision;
      cancelAnimationFrame(raf);
      dock.hidden = true;
    },
  };
}
