import { useEffect, useRef, useState, type CSSProperties } from 'react';
import playIcon from '../assets/home/play.svg';
import { cataloguePortrait } from '../features/avatar/catalogue';
import { portraitTracking, type Tracking } from '../features/avatar/tracking';
import { portraitHover } from '../features/avatar/hover';
import { backpackReady, handoffStart, handoffEnd, journeyGesture } from '../features/avatar/journey';
import type { loadWave } from '../features/avatar/wave';

type Wave = Awaited<ReturnType<typeof loadWave>>;

export default function Portrait({ src }: { src: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const character = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const equipCanvas = useRef<HTMLCanvasElement>(null);
  const gaze = useRef<Tracking | null>(null);
  const wave = useRef<Wave | null>(null);
  const mounted = useRef(false);
  const busy = useRef(false);
  const reduced = useRef(false);
  const onHomeLine = useRef(true);
  const playbackFrame = useRef(1);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(false);
  const [frame, setFrame] = useState(1);
  const [message, setMessage] = useState('');

  function showPlaybackFrame(value: number) {
    playbackFrame.current = value;
    if (onHomeLine.current) setFrame(value);
  }

  useEffect(() => {
    mounted.current = true;
    setReady(true);
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const backdrop = stage.current!;
    const figure = character.current!;
    const header = document.querySelector<HTMLElement>('.site-header')!;
    const destination = document.getElementById('journey')!;
    const hold = destination.querySelector<HTMLImageElement>('.journey-portrait')!;
    const publications = document.getElementById('publications')!;
    const engineering = document.getElementById('engineering')!;
    const baking = document.getElementById('baking')!;
    const contact = document.getElementById('contact')!;
    const dock = document.querySelector<HTMLElement>('.section-dock')!;
    const corner = dock.querySelector<HTMLElement>('.dock-character')!;
    const tracking = portraitTracking(figure, corner);
    gaze.current = tracking;
    const catalogue = cataloguePortrait(dock, tracking, () => hover.refresh());
    const hover = portraitHover(figure, () => {
      if (reduced.current) return null;
      if (onHomeLine.current) return figure;
      return catalogue.settled() ? corner : null;
    }, () => {
      if (canvas.current?.hidden) void greet();
    }, tracking);
    const dockStill = dock.querySelector('img')!;
    const neutral = dockStill.src;
    let initial = true;
    const navLinks = [...header.querySelectorAll<HTMLAnchorElement>('a[href]')];
    let activeSection = '';
    const gesture = journeyGesture(equipCanvas.current!);
    const links = document.querySelectorAll('a[href="#journey"]');
    const prepare = () => { if (!reduced.current) void gesture.prepare(); };
    for (const link of links) {
      link.addEventListener('pointerenter', prepare);
      link.addEventListener('focus', prepare);
      link.addEventListener('pointerdown', prepare);
    }
    function placePortrait() {
      const box = backdrop.getBoundingClientRect();
      const distance = destination.getBoundingClientRect().top + scrollY - header.offsetHeight;
      const progress = Math.min(1, Math.max(0, scrollY / Math.max(1, distance)));
      const travel = Math.min(1, progress / backpackReady);
      const arrived = reduced.current ? distance - scrollY < 1 : travel === 1;
      const publicationsTop = publications.getBoundingClientRect().top - header.offsetHeight;
      const engineeringTop = engineering.getBoundingClientRect().top - header.offsetHeight;
      const bakingTop = baking.getBoundingClientRect().top - header.offsetHeight;
      const contactTop = contact.getBoundingClientRect().top - header.offsetHeight;
      const viewport = innerHeight - header.offsetHeight;
      // Start removing the previous accessory just before the navigation changes.
      const cue = viewport * (reduced.current ? .45 : .60);
      const pose = contactTop < cue ? 'phone' : bakingTop < cue ? 'chef' : engineeringTop < cue ? 'headphones'
        : publicationsTop < cue ? 'glasses' : 'backpack';
      const threshold = viewport * .45;
      const section = contactTop < threshold ? '#contact' : bakingTop < threshold ? '#baking'
        : engineeringTop < threshold ? '#engineering' : publicationsTop < threshold ? '#publications'
        : arrived ? '#journey' : '#home';
      if (activeSection !== section) {
        for (const link of navLinks) {
          if (link.hash === section) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        }
        activeSection = section;
      }
      if (!arrived && !dock.hidden) {
        dockStill.src = neutral;
        dockStill.hidden = false;
        dock.querySelector('canvas')!.hidden = true;
      }
      onHomeLine.current = progress < handoffStart;
      void catalogue.show(arrived ? pose : null, reduced.current, initial);
      initial = false;
      const blend = reduced.current ? 0 : travel * travel * (3 - 2 * travel);
      if (progress > 0 && !arrived) prepare();
      gesture.draw(reduced.current || arrived ? 0 : progress);
      hold.toggleAttribute('data-travelling', !reduced.current && !arrived);
      figure.hidden = arrived;
      figure.style.pointerEvents = progress === 0 ? '' : 'none';
      if (!arrived) {
        tracking.place(progress < handoffEnd && !reduced.current ? 'home' : null,
          Math.max(0, 1 - progress / handoffStart));
      }
      hover.refresh();
      if (onHomeLine.current) setFrame(playbackFrame.current);
      if (controls.current) {
        controls.current.style.opacity = String(reduced.current ? Number(!arrived) : 1 - travel);
        controls.current.inert = arrived;
      }
      if (!arrived) {
        // Keep the landing point independent of the image's hover scale.
        const dockBox = corner.getBoundingClientRect();
        const x = (dockBox.left + dockBox.width / 2 - (box.left + box.width / 2)) * blend;
        const y = (dockBox.bottom - box.bottom) * blend;
        const scale = 1 + (dockBox.height / box.height - 1) * blend;
        figure.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
      }
    }
    function applyPreference() {
      reduced.current = preference.matches;
      placePortrait();
      if (preference.matches) {
        wave.current?.stop();
        setActive(false);
        showPlaybackFrame(1);
      }
    }
    applyPreference();
    preference.addEventListener('change', applyPreference);
    function graphicsLost(event: Event) {
      event.preventDefault();
      wave.current?.stop();
      tracking.wave(1);
      showPlaybackFrame(1);
      setActive(false);
      setMessage('Hello! The animated portrait is unavailable. You can still explore the portfolio.');
    }
    const surface = canvas.current;
    surface?.addEventListener('contextlost', graphicsLost);
    window.addEventListener('scroll', placePortrait, { passive: true });
    window.addEventListener('resize', placePortrait);
    const observer = new ResizeObserver(placePortrait);
    observer.observe(backdrop);
    observer.observe(destination);
    observer.observe(publications);
    observer.observe(engineering);
    observer.observe(baking);
    observer.observe(contact);
    return () => {
      mounted.current = false;
      gesture.dispose();
      hover.dispose();
      catalogue.dispose();
      tracking.dispose();
      gaze.current = null;
      hold.removeAttribute('data-travelling');
      for (const link of links) {
        link.removeEventListener('pointerenter', prepare);
        link.removeEventListener('focus', prepare);
        link.removeEventListener('pointerdown', prepare);
      }
      preference.removeEventListener('change', applyPreference);
      surface?.removeEventListener('contextlost', graphicsLost);
      observer.disconnect();
      window.removeEventListener('scroll', placePortrait);
      window.removeEventListener('resize', placePortrait);
      wave.current?.stop();
      wave.current = null;
    };
  }, []);

  async function greet() {
    if (reduced.current) {
      setMessage('Hello! Pranav is waving hello. Reduced motion keeps the still portrait.');
      return;
    }
    if (busy.current) return;
    busy.current = true;
    setMessage('Loading the wave…');
    try {
      if (!wave.current) {
        const { loadWave } = await import('../features/avatar/wave');
        const controller = await loadWave(canvas.current!);
        if (!mounted.current || reduced.current) {
          return;
        }
        wave.current = controller;
      }
      setMessage('Pranav is waving hello.');
      wave.current.play(value => {
        gaze.current?.wave(value);
        setActive(true);
        showPlaybackFrame(Math.ceil(value / 3));
      }, () => {
        gaze.current?.wave(1);
        setActive(false);
        showPlaybackFrame(1);
        setMessage('Hello! The wave has finished.');
      });
    } catch {
      setActive(false);
      setMessage('Hello! The animated portrait is unavailable. You can still explore the portfolio.');
    } finally {
      busy.current = false;
    }
  }

  return <div className="portrait-studio">
    <div className="portrait-stage" ref={stage}>
      <div className="portrait-character" ref={character}>
        <img className="portrait-image" src={src} alt="Portrait of Pranav Iyer" width={800} height={1000} style={{ visibility: active ? 'hidden' : 'visible' }} />
        <canvas className="equip-canvas" ref={equipCanvas} hidden aria-hidden="true" />
        <canvas className="portrait-canvas" ref={canvas} hidden={!active} aria-hidden="true" />
      </div>
    </div>
    <div className="transport" ref={controls} role="group" aria-label="Portrait greeting">
      <button className="wave" type="button" onClick={greet} disabled={!ready} aria-label="Wave hello"><img src={playIcon.src} alt="" width={11} height={11} />Wave</button>
      <div className="timeline" aria-hidden="true" style={{ '--progress': `${(frame - 1) / 19 * 100}%` } as CSSProperties}>
        {Array.from({ length: 20 }, (_, index) => <i key={index} />)}
        <span className="playhead" />
      </div>
      <div className="frame-count" aria-hidden="true">{String(frame).padStart(2, '0')}<span> / 20</span></div>
    </div>
    <p className="sr-only" role="status">{message}</p>
  </div>;
}
