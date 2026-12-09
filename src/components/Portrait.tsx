import { useEffect, useRef, useState, type CSSProperties } from 'react';
import playIcon from '../assets/home/play.svg';
import type { loadWave } from '../features/avatar/wave';

type Wave = Awaited<ReturnType<typeof loadWave>>;

export default function Portrait({ src }: { src: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wave = useRef<Wave | null>(null);
  const mounted = useRef(false);
  const busy = useRef(false);
  const reduced = useRef(false);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(false);
  const [frame, setFrame] = useState(1);
  const [corner, setCorner] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    mounted.current = true;
    setReady(true);
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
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
      setActive(false);
      setMessage('Hello! The animated portrait is unavailable. You can still explore the portfolio.');
    }
    const surface = canvas.current;
    surface?.addEventListener('webglcontextlost', graphicsLost);
    const home = document.getElementById('home');
    const observer = new IntersectionObserver(([entry]) => {
      setCorner(!entry.isIntersecting && entry.boundingClientRect.bottom < 0);
    });
    if (home) observer.observe(home);
    return () => {
      mounted.current = false;
      preference.removeEventListener('change', applyPreference);
      surface?.removeEventListener('webglcontextlost', graphicsLost);
      observer.disconnect();
      wave.current?.dispose();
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
        const controller = await loadWave(canvas.current!, new URL('./avatar/pranav.glb', document.baseURI).href);
        if (!mounted.current || reduced.current) {
          controller.dispose();
          return;
        }
        wave.current = controller;
      }
      setMessage('Pranav is waving hello.');
      wave.current.play(value => { setActive(true); setFrame(value); }, () => {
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
    <div className="portrait-stage">
      <img className="portrait-image" src={src} alt="Portrait of Pranav Iyer" width={800} height={1000} style={{ visibility: active ? 'hidden' : 'visible' }} />
      <canvas className="portrait-canvas" ref={canvas} hidden={!active} aria-hidden="true" />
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
    {corner && <img className="corner-portrait" src={src} alt="" width={100} height={125} />}
  </div>;
}
