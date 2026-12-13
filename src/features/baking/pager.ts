import { createLeaf } from './leaf';

type Turn = {
  leaf: ReturnType<typeof createLeaf>;
  from: number;
  to: number;
  goal: 0 | 1;
  frame: number;
};

// Keep only the latest destination. A change of mind can reverse the current
// leaf in place without stacking more copies of the spread.
export function createPager(book: HTMLElement, count: number, render: (index: number) => void) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let requested = 0;
  let direction = 1;
  let active: Turn | undefined;

  function show(index: number) {
    if (current === index) return;
    current = index;
    render(index);
  }

  function finish(continueQueue: boolean) {
    if (!active) return;
    const turn = active;
    active = undefined;
    cancelAnimationFrame(turn.frame);
    turn.leaf.dispose();
    show(continueQueue ? (turn.goal ? turn.to : turn.from) : requested);
    if (!continueQueue) return;
    if (requested !== current) return start();

    // A longer caption can push the focused controls below a short viewport.
    const { top, bottom } = book.getBoundingClientRect();
    if (top > 0 && top < innerHeight * .38 && bottom > innerHeight - 10
      && book.querySelector('.book-controls :focus')) {
      window.scrollBy(0, bottom - innerHeight + 10);
    }
  }

  function start() {
    if (current === requested) return;
    if (reduced.matches || !CSS.supports('transform', 'perspective(500px) rotateY(10deg)')) {
      show(requested);
      return;
    }
    const from = current;
    const to = requested;
    const leaf = createLeaf(book, direction, () => show(to));
    const turn: Turn = { from, to, leaf, goal: 1, frame: 0 };
    active = turn;
    let elapsed = 0;
    let last: number | undefined;
    function frame(stamp: number) {
      if (active !== turn) return;
      const delta = last === undefined ? 0 : Math.min(54, stamp - last);
      last = stamp;
      const queued = requested !== (turn.goal ? to : from);
      const step = delta * (queued ? 2.2 : 1);
      elapsed += turn.goal ? step : -step;
      if (turn.goal ? elapsed >= leaf.duration : elapsed <= 0) {
        finish(true);
        return;
      }
      leaf.paint(elapsed / leaf.duration);
      turn.frame = requestAnimationFrame(frame);
    }
    turn.frame = requestAnimationFrame(frame);
  }

  function select(index: number, dir = index > requested ? 1 : -1) {
    requested = (index + count) % count;
    direction = dir;
    if (!active) start();
    else if (requested === active.from) active.goal = 0;
    else if (requested === active.to) active.goal = 1;
  }

  const settle = () => finish(false);
  reduced.addEventListener('change', settle);
  window.addEventListener('resize', settle);
  window.addEventListener('pagehide', settle);
  document.addEventListener('visibilitychange', () => { if (document.hidden) settle(); });
  document.querySelector('.site-header')?.addEventListener('click', settle);

  return { select, step: (dir: number) => select(requested + dir, dir), settle };
}
