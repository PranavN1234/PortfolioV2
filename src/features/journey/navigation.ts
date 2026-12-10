// Fragment links also switch views through CSS before the scripts have loaded.
export type Departure = { duration: number; signal: AbortSignal };

export function enableJourneyNavigation() {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const route = () => location.hash === '#journey' ? 'journey' : 'home';
  let controller: AbortController | undefined;
  let timer = 0;

  function showView(focus: boolean) {
    window.clearTimeout(timer);
    controller?.abort();
    controller = undefined;
    const view = route();
    root.dataset.view = view;
    delete root.dataset.leaving;
    const section = document.getElementById(view)!;
    for (const panel of document.querySelectorAll<HTMLElement>('main > section')) {
      panel.inert = panel !== section;
    }
    for (const link of document.querySelectorAll<HTMLAnchorElement>('header a[href]')) {
      if (link.hash === '#' + view) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (focus) {
      window.scrollTo(0, 0);
      section.focus({ preventScroll: true });
    }
  }

  showView(false);
  window.addEventListener('popstate', () => showView(true));
  window.addEventListener('hashchange', () => showView(true));
  window.addEventListener('pageshow', event => { if (event.persisted) showView(false); });
  reduced.addEventListener('change', () => { if (controller) showView(true); });

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href="#journey"], a[href="#home"]');
    if (!link) return;
    event.preventDefault();
    link.closest('details')?.removeAttribute('open');
    const target = link.hash.slice(1);
    if (controller && target === route()) return;
    if (link.hash !== location.hash) history.pushState(null, '', link.hash);
    const from = root.dataset.view!;
    if (from === target || reduced.matches || controller) {
      showView(true);
      return;
    }

    controller = new AbortController();
    const duration = from === 'home' ? 1000 : 150;
    const section = document.getElementById(from)!;
    section.inert = true;
    root.dataset.leaving = from;
    if (from === 'home') {
      section.dispatchEvent(new CustomEvent<Departure>('portfolio:depart', {
        detail: { duration, signal: controller.signal },
      }));
    }
    timer = window.setTimeout(() => {
      showView(true);
      document.getElementById(target)!.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 140, easing: 'ease-out',
      });
    }, duration);
  });
}
