// Keep fragment links usable before hydration, for modified clicks, and in reduced motion.
export function enableJourneyNavigation() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let animation = 0;
  const cancel = () => cancelAnimationFrame(animation);
  for (const event of [
    'wheel',
    'touchstart',
    'pointerdown',
    'keydown',
    'pagehide',
    'popstate',
  ]) {
    window.addEventListener(event, cancel, { passive: true });
  }
  reduced.addEventListener('change', cancel);
  document.addEventListener('click', (event) => {
    if (
      event.defaultPrevented ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const link = (event.target as Element).closest<HTMLAnchorElement>(
      'a[href="#journey"], a[href="#home"], a[href="#publications"], a[href="#engineering"], a[href="#baking"]',
    );
    if (!link) return;
    const hash = link.hash;
    const target = document.querySelector<HTMLElement>(hash);
    if (!target) return;
    link.closest('details')?.removeAttribute('open');
    if (reduced.matches || (hash !== '#home' && hash !== '#journey')) return;
    const start = window.scrollY;
    const end =
      hash === '#home'
        ? 0
        : target.getBoundingClientRect().top +
          start -
          parseFloat(getComputedStyle(target).scrollMarginTop);
    if (Math.abs(start - end) < 2) return;
    event.preventDefault();
    cancel();
    const started = performance.now();
    const travel = (now: number) => {
      const t = Math.min(1, (now - started) / 1050);
      window.scrollTo(0, start + (end - start) * t * t * (3 - 2 * t));
      if (t < 1) {
        animation = requestAnimationFrame(travel);
      } else {
        if (location.hash !== hash) history.pushState(null, '', hash);
        target.focus({ preventScroll: true });
      }
    };
    animation = requestAnimationFrame(travel);
  });
}
