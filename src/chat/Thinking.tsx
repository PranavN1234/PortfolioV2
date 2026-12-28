import { useEffect, useRef } from 'react';
import sheet from '../assets/chat/think.webp?url';
import './motion.css';

// 24 fps renders from ThinkIn (0–17), ThinkLoop (18–65) and AnswerNod (66–81).
export function Thinking({ waiting, answered }: { waiting: boolean; answered: boolean }) {
  const face = useRef<HTMLImageElement>(null);
  const frame = useRef(0);

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const start = performance.now();
    const from = frame.current >= 66 ? 0 : Math.min(18, frame.current);
    let request = 0;
    function paint(index: number) {
      frame.current = index;
      face.current!.style.transform = 'translate(' + -(index % 10) * 10 + '%, ' + -Math.floor(index / 10) * 100 / 9 + '%)';
    }
    function tick() {
      if (motion.matches) return paint(0);
      const elapsed = Math.floor((performance.now() - start) * 24 / 1000);
      if (waiting) {
        const i = from + elapsed;
        paint(i < 18 ? i : 18 + (i - 18) % 48);
      } else if (elapsed < from) {
        paint(from - elapsed);
      } else if (answered && elapsed < from + 16) {
        paint(66 + elapsed - from);
      } else return paint(0);
      request = requestAnimationFrame(tick);
    }
    function reset() {
      cancelAnimationFrame(request);
      paint(0);
      if (waiting && !motion.matches) tick();
    }
    motion.addEventListener('change', reset);
    tick();
    return () => {
      cancelAnimationFrame(request);
      motion.removeEventListener('change', reset);
    };
  }, [waiting, answered]);

  return <img ref={face} className="chat-frames" src={sheet} alt=""
    onLoad={event => event.currentTarget.classList.add('loaded')} />;
}
