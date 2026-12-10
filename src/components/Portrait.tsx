import { useEffect, useRef, useState, type CSSProperties } from 'react';
import playIcon from '../assets/home/play.svg';
import { journeyGesture } from '../features/avatar/journey';
import type { loadWave } from '../features/avatar/wave';

type Wave = Awaited<ReturnType<typeof loadWave>>;

export default function Portrait({ src }: { src: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const character = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const equipCanvas = useRef<HTMLCanvasElement>(null);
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
    const home = document.getElementById('home')!;
    const backdrop = stage.current!;
    const figure = character.current!;
    const header = document.querySelector<HTMLElement>('.site-header')!;
    const destination = document.getElementById('journey')!;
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
      const blend = reduced.current
        ? Number(home.getBoundingClientRect().bottom <= 0)
        : progress * progress * (3 - 2 * progress);
      if (progress > 0 && progress < 1) prepare();
      gesture.draw(reduced.current ? 0 : progress);
      figure.style.opacity = String(reduced.current ? 1 - blend : Math.min(1, (1 - progress) / .14));
      figure.style.visibility = progress >= .999 || (reduced.current && blend === 1) ? 'hidden' : 'visible';
      figure.style.pointerEvents = progress === 0 ? '' : 'none';
      onHomeLine.current = progress === 0;
      if (onHomeLine.current) setFrame(playbackFrame.current);
      if (controls.current) {
        controls.current.style.opacity = String(reduced.current ? 1 - blend : 1 - progress);
        controls.current.inert = blend === 1;
      }
      // Move the figure's bottom center from its stage to the corner.
      const x = (document.documentElement.clientWidth - 70 - (box.left + box.width / 2)) * blend;
      const y = (innerHeight - 20 - box.bottom) * blend;
      const scale = 1 + (125 / box.height - 1) * blend;
      figure.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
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
    return () => {
      mounted.current = false;
      gesture.dispose();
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
        setActive(true);
        showPlaybackFrame(value);
      }, () => {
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
      <div className="portrait-character" ref={character} onPointerEnter={event => {
        if (event.pointerType === 'mouse' && !reduced.current && !active) void greet();
      }}>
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
