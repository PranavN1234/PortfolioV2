import type { Tracking } from './tracking';

// Measure the fixed frame, never the scaled image or the full-width phone margin.
export function portraitHover(home: HTMLElement, current: () => HTMLElement | null,
  greet: () => void, tracking: Tracking) {
  let anchor: HTMLElement | null = null;
  let mouse: { x: number; y: number; inspector: boolean } | null = null;
  let inside = false;
  let zoom = 1;
  let goal = 1;
  let raf = 0;
  let last = 0;

  function reset() {
    cancelAnimationFrame(raf);
    raf = 0;
    anchor?.style.removeProperty('--portrait-zoom');
    anchor = null;
    inside = false;
    zoom = goal = 1;
  }

  function tick(now: number) {
    const elapsed = Math.min(64, Math.max(0, now - last));
    last = now;
    zoom += (goal - zoom) * (1 - Math.exp(-elapsed / (goal > zoom ? 82 : 108)));
    if (Math.abs(goal - zoom) < .00005) zoom = goal;
    anchor?.style.setProperty('--portrait-zoom', String(zoom));
    raf = goal === zoom ? 0 : requestAnimationFrame(tick);
  }

  function update(frame: HTMLElement | null) {
    if (frame !== anchor) reset();
    if (!frame || !mouse) return;
    const box = frame.getBoundingClientRect();
    const dx = Math.max(0, box.left - mouse.x, mouse.x - box.right);
    const dy = Math.max(0, box.top - mouse.y, mouse.y - box.bottom);
    const t = mouse.inspector ? 0 : Math.max(0, 1 - Math.hypot(dx, dy) / 160);
    anchor = frame;
    goal = 1 + (frame === home ? .08 : .04) * t * t * (3 - 2 * t);
    if (frame === home && t > 0 && !inside) greet();
    inside = t > 0;
    if (!raf && goal !== zoom) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  function move(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    tracking.move(event);
    mouse = { x: event.clientX, y: event.clientY,
      inspector: event.target instanceof Element && !!event.target.closest('.wave-inspector') };
    update(current());
  }

  // A pan cancels the pointer. A tap must land on the portrait itself.
  function tap(event: PointerEvent) {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    leave();
    if (current() === home && event.target instanceof Node && home.contains(event.target)) greet();
  }

  function leave() {
    mouse = null;
    tracking.leave();
    reset();
  }

  window.addEventListener('pointerup', tap, { passive: true });
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('blur', leave);
  document.documentElement.addEventListener('pointerleave', leave);
  return {
    refresh() {
      const frame = current();
      // Recheck the waiting pointer on landing, without waving on scroll.
      if (frame === home) {
        if (anchor !== home) reset();
      } else update(frame);
    },
    dispose() {
      reset();
      window.removeEventListener('pointerup', tap);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('blur', leave);
      document.documentElement.removeEventListener('pointerleave', leave);
    },
  };
}
