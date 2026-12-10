import { useEffect, useRef, useState, type CSSProperties } from 'react';
import playIcon from '../assets/home/play.svg';
import { journeyGesture } from '../features/avatar/journey';
import type { loadWave } from '../features/avatar/wave';
import type { Departure } from '../features/journey/navigation';

type Wave = Awaited<ReturnType<typeof loadWave>>;

export default function Portrait({ src }: { src: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const equipCanvas = useRef<HTMLCanvasElement>(null);
  const wave = useRef<Wave | null>(null);
  const mounted = useRef(false);
  const busy = useRef(false);
  const reduced = useRef(false);
  const departing = useRef(false);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(false);
  const [frame, setFrame] = useState(1);
  const [message, setMessage] = useState('');

  useEffect(() => {
    mounted.current = true;
    setReady(true);
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const home = document.getElementById('home')!;
    const gesture = journeyGesture(equipCanvas.current!);
    const links = document.querySelectorAll('a[href="#journey"]');
    const prepare = () => { if (!reduced.current) void gesture.prepare(); };
    for (const link of links) {
      link.addEventListener('pointerenter', prepare);
      link.addEventListener('focus', prepare);
      link.addEventListener('pointerdown', prepare);
    }
    let animation = 0;
    function reset() {
      cancelAnimationFrame(animation);
      gesture.reset();
      departing.current = false;
      wave.current?.stop();
      setActive(false);
      setFrame(1);
      setMessage('');
    }
    function depart(event: Event) {
      const { signal, duration } = (event as CustomEvent<Departure>).detail;
      departing.current = true;
      prepare();
      const bridge = wave.current?.handoff();
      const lead = bridge?.duration ?? 0;
      const started = performance.now();
      stage.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      function tick(now: number) {
        const elapsed = now - started;
        bridge?.draw(elapsed);
        if (elapsed >= lead) {
          const progress = (elapsed - lead) / (duration * .85 - lead);
          gesture.draw(progress, bridge?.raised ?? false);
        }
        if (elapsed < duration) animation = requestAnimationFrame(tick);
      }
      signal.addEventListener('abort', reset, { once: true });
      tick(started);
    }
    home.addEventListener('portfolio:depart', depart);
    function applyPreference() {
      reduced.current = preference.matches;
      if (preference.matches) {
        wave.current?.stop();
        setActive(false);
        setFrame(1);
      }
    }
    applyPreference();
    preference.addEventListener('change', applyPreference);
    function graphicsLost(event: Event) {
      event.preventDefault();
      wave.current?.stop();
      setFrame(1);
      setActive(false);
      setMessage('Hello! The animated portrait is unavailable. You can still explore the portfolio.');
    }
    const surface = canvas.current;
    surface?.addEventListener('contextlost', graphicsLost);
    return () => {
      mounted.current = false;
      cancelAnimationFrame(animation);
      home.removeEventListener('portfolio:depart', depart);
      for (const link of links) {
        link.removeEventListener('pointerenter', prepare);
        link.removeEventListener('focus', prepare);
        link.removeEventListener('pointerdown', prepare);
      }
      preference.removeEventListener('change', applyPreference);
      surface?.removeEventListener('contextlost', graphicsLost);
      wave.current?.stop();
      wave.current = null;
    };
  }, []);

  async function greet() {
    if (reduced.current) {
      setMessage('Hello! Pranav is waving hello. Reduced motion keeps the still portrait.');
      return;
    }
    if (busy.current || departing.current) return;
    busy.current = true;
    setMessage('Loading the wave…');
    try {
      if (!wave.current) {
        const { loadWave } = await import('../features/avatar/wave');
        const controller = await loadWave(canvas.current!);
        if (!mounted.current || reduced.current || departing.current || document.documentElement.dataset.view !== 'home') {
          return;
        }
        wave.current = controller;
      }
      setMessage('Pranav is waving hello.');
      wave.current.play(value => {
        setActive(true);
        setFrame(value);
      }, () => {
        setActive(false);
        setFrame(1);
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
      <div className="portrait-character" onPointerEnter={event => {
        if (event.pointerType === 'mouse' && !reduced.current && !active) void greet();
      }}>
        <img className="portrait-image" src={src} alt="Portrait of Pranav Iyer" width={800} height={1000} style={{ visibility: active ? 'hidden' : 'visible' }} />
        <canvas className="equip-canvas" ref={equipCanvas} hidden aria-hidden="true" />
        <canvas className="portrait-canvas" ref={canvas} hidden={!active} aria-hidden="true" />
      </div>
    </div>
    <div className="transport" role="group" aria-label="Portrait greeting">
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
