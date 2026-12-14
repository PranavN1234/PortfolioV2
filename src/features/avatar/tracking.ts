import home from '../../assets/greetings/look-home.webp?url';
import backpack from '../../assets/greetings/look-backpack.webp?url';
import glasses from '../../assets/greetings/look-glasses.webp?url';
import headphones from '../../assets/greetings/look-headphones.webp?url';
import chef from '../../assets/greetings/look-chef.webp?url';
import phone from '../../assets/greetings/look-phone.webp?url';
import { headRenderer } from './head';
import { wave } from './waveLayout';

const sheets = { home, backpack, glasses, headphones, chef, phone };
type Pose = keyof typeof sheets;
export type Tracking = ReturnType<typeof portraitTracking>;

const restingYaw = -.245;
const restingPitch = -.03;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

// A single canvas tracks the settled portrait until the Journey dissolve
// finishes or the section player starts an accessory change.
export function portraitTracking(figure: HTMLElement, corner: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.className = 'gaze';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  let pose: Pose | null = null;
  let image: HTMLImageElement | null = null;
  let pointer: { x: number; y: number } | null = null;
  let head: ReturnType<typeof headRenderer> | null = null;
  let follow = 1;
  let frame = 0;
  let yaw = restingYaw, pitch = restingPitch;
  let yawSpeed = 0, pitchSpeed = 0;
  let raf = 0, last = 0;

  function request() {
    if (raf || !ctx || !pose || (!pointer && !canvas.isConnected) || ctx.isContextLost?.()) return;
    if (!image && pointer) {
      const next = image = new Image();
      next.src = sheets[pose];
      next.decode().then(() => {
        if (next !== image) return;
        canvas.width = next.naturalWidth / wave.cols;
        canvas.height = canvas.width * 5 / 4;
        head = headRenderer(next, canvas.height, pose === 'home', pose === 'phone');
        request();
      }).catch(() => {
        // Leave the original still or wave visible if this sheet is unavailable.
      });
      return;
    }
    if (head) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  function paint() {
    if (!head || !image || !ctx) return;
    // Settle the head and lower an active hand before the backpack appears.
    // Frames 0..16 lift the hand. Rewind those instead of playing a full wave.
    const arm = frame < 17 ? frame * follow : frame + (wave.frames - 1 - frame) * (1 - follow);
    const index = Math.round(arm);
    const { width, height } = canvas;
    const face = head(restingYaw + (yaw - restingYaw) * follow, restingPitch + (pitch - restingPitch) * follow);
    ctx.clearRect(0, 0, width, height);
    ctx.putImageData(face, (width - face.width) / 2, 0);
    ctx.globalCompositeOperation = 'destination-over';
    ctx.drawImage(image, index % wave.cols * width, Math.floor(index / wave.cols) * height,
      width, height, 0, 0, width, height);
  }

  function tick(now: number) {
    raf = 0;
    if (!pose || !image || !ctx) return;
    const large = pose === 'home';
    const anchor = large ? figure : corner;
    const box = anchor.getBoundingClientRect();
    const dx = pointer ? pointer.x - (box.left + box.width / 2) : 0;
    const dy = pointer ? pointer.y - (box.bottom - box.height * (large ? .71 : .64)) : 0;
    const depth = large ? Math.max(235, innerWidth * .22) : Math.max(175, innerWidth * .235);
    const horizontal = .545 * Math.atan2(dx, Math.hypot(depth, dy * .62));
    const vertical = .33 * Math.atan2(dy, Math.hypot(depth * .75, dx * .46));
    const targetYaw = !pointer ? restingYaw : pose === 'phone' ? clamp(horizontal, -.51, .22) : clamp(horizontal, -.7, .7);
    const upperLimit = pose === 'chef' ? -.27 : pose === 'phone' ? -.24 : -.34;
    const targetPitch = !pointer ? restingPitch : clamp(vertical, upperLimit, .30);
    // Critically damped rotation. Keep velocity continuous through reversals
    // and aim from the unscaled anchor so zoom cannot steer the head.
    const dt = clamp(now - last, 1, 50) / 1000;
    last = now;
    const rate = 16;
    const decay = Math.exp(-rate * dt);
    const turn = yawSpeed + rate * (yaw - targetYaw);
    const nod = pitchSpeed + rate * (pitch - targetPitch);
    yaw = targetYaw + (yaw - targetYaw + turn * dt) * decay;
    pitch = targetPitch + (pitch - targetPitch + nod * dt) * decay;
    yawSpeed = (yawSpeed - rate * turn * dt) * decay;
    pitchSpeed = (pitchSpeed - rate * nod * dt) * decay;
    const moving = Math.abs(yaw - targetYaw) + Math.abs(pitch - targetPitch) > .0005
      || Math.abs(yawSpeed) + Math.abs(pitchSpeed) > .01;
    if (!moving) {
      yaw = targetYaw;
      pitch = targetPitch;
      yawSpeed = pitchSpeed = 0;
    }
    if (!moving && !pointer) {
      canvas.remove();
      return;
    }
    paint();
    if (!canvas.isConnected) {
      canvas.dataset.pose = pose;
      anchor.append(canvas);
    }
    if (moving) raf = requestAnimationFrame(tick);
  }

  function clear() {
    cancelAnimationFrame(raf);
    raf = 0;
    canvas.remove();
    image = null;
    head = null;
    frame = 0;
    yaw = restingYaw;
    pitch = restingPitch;
    yawSpeed = pitchSpeed = 0;
  }

  // A lost overlay must reveal the still or the original playing wave.
  canvas.addEventListener('contextlost', clear);
  canvas.addEventListener('contextrestored', request);
  return {
    place(next: Pose | null, weight = 1) {
      if (pose !== next) clear();
      pose = next;
      // Match the scroll frame synchronously, including a rapid reversal.
      const redraw = follow !== weight && canvas.isConnected;
      follow = weight;
      if (redraw) paint();
      request();
    },
    move(event: PointerEvent) {
      if (pointer && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 2) return;
      pointer = { x: event.clientX, y: event.clientY };
      request();
    },
    leave() {
      pointer = null;
      request();
    },
    wave(value: number) {
      if (pose !== 'home') return;
      frame = value - 1;
      request();
    },
    dispose() {
      pose = null;
      canvas.removeEventListener('contextlost', clear);
      canvas.removeEventListener('contextrestored', request);
      clear();
    },
  };
}
