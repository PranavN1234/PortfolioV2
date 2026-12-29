import { useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { papers } from '../features/publications/papers';
import { Thinking } from './Thinking';
import './preview.css';

import { askKnowledge } from './client';
declare const PRODUCTION_CHAT: boolean;
const connected = PRODUCTION_CHAT || new URLSearchParams(location.search).get('chat') === 'knowledge';

const repo = 'https://github.com/PranavN1234/PortfolioV2/blob/main/';
type Reply = { text: string; url?: string; label?: string; clarify?: boolean;
  links?: {url: string; label: string}[] };

function sources(reply: Reply) {
  const links = reply.links ?? (reply.url ? [{url:reply.url, label:reply.label}] : []);
  return links.map(({url, label}, i) =>
    <a key={i} href={url} target="_blank" rel="noopener">{label} → </a>);
}
type Turn = { question: string; reply?: Reply };
const messages = {
  idle: '', waiting: 'Thinking…', stopped: 'Reply stopped.',
  failed: 'Couldn’t answer that. Try again.', limited: 'Too many questions. Please try again later.',
};
type Phase = keyof typeof messages;

function currentPaper() {
  const selected = document.querySelector<HTMLSelectElement>('.topic-select');
  return selected && document.querySelector('a[href="#publications"][aria-current]')
    ? papers[selected.selectedIndex] : undefined;
}

function example(question: string, previous?: Reply): Reply {
  if (/^(tell me more|source)\??$/i.test(question) && previous?.url)
    return { ...previous, text: 'You can explore the details in the original source.' };
  if (/avatar|wave|animation|project/i.test(question)) return {
    text: 'The browser plays frames rendered from the 3D model. With reduced motion it shows a still portrait.',
    url: repo + 'src/components/Portrait.tsx', label: 'Portrait component',
  };
  if (/site|stack|react|astro/i.test(question)) return {
    text: 'Astro builds the static pages. React handles the interactive portrait.',
    url: repo + 'docs/decisions/site-runtime.md', label: 'Site architecture',
  };
  const paper = currentPaper();
  if (paper && /author|who|paper|research|study|year|when/i.test(question)) {
    return {
      text: /author|who/i.test(question) ? paper.authors.join(', ') :
        /year|when/i.test(question) ? paper.venue + ', ' + paper.year : paper.question,
      url: 'https://doi.org/' + paper.doi, label: 'Read the paper',
    };
  }
  return { text: 'I don’t have a sample answer for that. You can ask Pranav directly.' };
}

// Anchor to the live portrait, including the existing Home-to-corner handoff.
// Keep the panel above a phone keyboard without scrolling the underlying page.
function place(host: HTMLElement, open: boolean) {
  const docked = !document.querySelector<HTMLElement>('.section-dock')!.hidden;
  const box = document.querySelector(docked ? '.dock-character' : '.portrait-character')!.getBoundingClientRect();
  const view = window.visualViewport;
  const height = view?.height ?? innerHeight;
  const bottom = (view?.offsetTop ?? 0) + height;
  const width = view?.width ?? innerWidth;
  const left = view?.offsetLeft ?? 0;
  const size = open ? Math.min(box.height, width * .43, height * .54) : box.height;
  const center = open && width <= 800 ? left + width - size / 2 - 12 : box.left + box.width / 2;
  const base = open ? Math.min(bottom - 80, Math.max(box.bottom - (docked ? 70 : 0), bottom - height + 210)) : box.bottom;
  const edge = Math.min(left + width - 14, center + size / 2);
  host.style.setProperty('--size', size + 'px');
  host.style.setProperty('--base', base + 'px');
  host.style.setProperty('--center', center + 'px');
  host.style.setProperty('--edge', edge + 'px');
  host.style.setProperty('--room', Math.max(100, base - bottom + height - 24) + 'px');
}

function Chat() {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [history, setHistory] = useState(false);
  const [draft, setDraft] = useState('');
  const pending = useRef<AbortController | null>(null);
  function stop() {
    clearTimeout(timer.current);
    pending.current?.abort();
    pending.current = null;
  }
  const timer = useRef<number | undefined>(undefined);
  const launcher = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const waiting = phase === 'waiting';
  const latest = turns.at(-1);
  const [starter, setStarter] = useState('How does the avatar wave?');

  useLayoutEffect(() => {
    const update = () => {
      const dock = document.querySelector<HTMLElement>('.section-dock')!;
      host.hidden = dock.hidden || !!document.querySelector('a[href="#home"][aria-current="location"]');
      if (host.hidden) {
        if (open) {
          clear();
          setOpen(false);
        }
        return;
      }
      place(host, open);
      if (open) setStarter(connected ? (currentPaper() ? 'Who wrote it?' : 'Tell me about your Amazon experience') : currentPaper() ? 'Who wrote this paper?' : 'How does the avatar wave?');
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.querySelector('.section-dock')!, { attributes: true, attributeFilter: ['hidden'] });
    document.querySelectorAll('a[href="#home"]').forEach(link =>
      observer.observe(link, { attributes: true, attributeFilter: ['aria-current'] }));
    window.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    visualViewport?.addEventListener('resize', update);
    visualViewport?.addEventListener('scroll', update);
    if (open) input.current!.focus({ preventScroll: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      visualViewport?.removeEventListener('resize', update);
      visualViewport?.removeEventListener('scroll', update);
      stop();
    };
  }, [open]);

  function clear() {
    stop();
    setTurns([]);
    setDraft('');
    setPhase('idle');
    setHistory(false);
  }

  function close() {
    clear();
    setOpen(false);
    launcher.current!.focus({ preventScroll: true });
  }

  function ask(value: string, retry = false) {
    const question = value.trim();
    if (!question || waiting) return;
    const previous = retry ? turns.slice(0, -1) : turns;
    const next = previous.slice(-19);
    setHistory(false);
    setTurns([...next, { question }]);
    setDraft('');
    setPhase('waiting');
    input.current!.focus({ preventScroll: true });
    if (connected) {
      const controller = new AbortController();
      pending.current = controller;
      // Only prior successful user questions can establish a follow-up topic.
      const history = previous.filter(turn => turn.reply).slice(-3)
        .map(turn => ({ role: 'user' as const, content: turn.question }));
      const paper = currentPaper();
      if (paper && /^(who wrote (it|this paper)|when was it published)\??$/i.test(question)) {
        history.push({ role: 'user', content: paper.title });
      }
      while (history.length && new Blob([JSON.stringify({question, history})]).size > 8192) history.shift();
      askKnowledge({question, history}, controller.signal).then(result => {
        if (controller.signal.aborted) return;
        if (result === 'limited') return setPhase('limited');
        setTurns([...next, { question, reply: result }]);
        setPhase('idle');
      }).catch(() => {
        if (!controller.signal.aborted) setPhase('failed');
      });
      return;
    }
    const reply = example(retry && question.startsWith('/') ? 'avatar' : question, previous.at(-1)?.reply);
    timer.current = window.setTimeout(() => {
      if (!retry && question === '/error') return setPhase('failed');
      if (!retry && question === '/limit') return setPhase('limited');
      setTurns([...next, { question, reply }]);
      setPhase('idle');
    }, 2750);
  }

  return <div className="corner-chat" data-open={open}
    onKeyDown={event => { if (open && event.key === 'Escape') close(); }}>
    <button className="chat-launch" ref={launcher} aria-expanded={open}
      aria-label={open ? 'Close chat' : 'Ask about Pranav'} onClick={() => open ? close() : setOpen(true)}>
      {!open && <span className="chat-aside" aria-hidden="true">
        <svg width="31" height="23" viewBox="0 0 31 23" fill="none">
          <path d="M10 1h8a9 9 0 0 1 8.2 12.7L29 19l-7-1a10 10 0 0 1-4 1h-8a9 9 0 0 1 0-18Z"
            fill="var(--paper)" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round"/>
          {[9,14,19].map(x => <circle key={x} cx={x} cy="10" r="1.45" fill="currentColor"/>)}
        </svg>
      </span>}
      {open && <span className="chat-figure"><Thinking waiting={waiting} answered={!!latest?.reply}/></span>}
    </button>
    {open && <section className="chat-panel" aria-label="Ask about Pranav">
      <div className="chat-bubble">
        <div className="chat-content" tabIndex={history ? 0 : undefined}>
          {history && <ol>{turns.map((turn, i) => <li key={i}>
            <strong>{turn.question}</strong>
            {turn.reply && <p>{turn.reply.text}</p>}
            {turn.reply && sources(turn.reply)}
          </li>)}</ol>}
          <div role="status" aria-atomic="true">
            {!history && (messages[phase] || latest?.reply?.text || 'What would you like to know?')}
          </div>
          {!history && latest?.reply && sources(latest.reply)}
          {!history && latest?.reply && !latest.reply.url && !latest.reply.links?.length &&
            !latest.reply.clarify && <a href="#contact" onClick={close}>Go to Contact →</a>}
          {!latest && <button onClick={() => ask(starter)}>{starter}</button>}
          {!waiting && phase !== 'idle' && <button onClick={() => ask(latest!.question, true)}>Retry</button>}
        </div>
      </div>
      <form onSubmit={event => { event.preventDefault(); ask(draft); }}>
        <input ref={input} aria-label="Your question" aria-describedby="chat-note" maxLength={1000}
          placeholder="Ask Pranav…" value={draft} onChange={event => setDraft(event.target.value)}
          readOnly={waiting} autoComplete="off" enterKeyHint="send"/>
        {waiting ? <button key="stop" type="button" onClick={() => {
          stop();
          setPhase('stopped');
          input.current!.focus({ preventScroll: true });
        }}>Stop</button> : draft.trim() && <button key="send" type="submit">Send</button>}
      </form>
      <footer>
        <span id="chat-note">{connected ? 'Portfolio Q&A' : 'AI demo'} · No private info. Close to clear.</span>
        {latest && <>
          <button onClick={() => setHistory(!history)} aria-expanded={history}>{history ? 'Back' : 'History'}</button>
          <button onClick={() => { clear(); input.current!.focus({ preventScroll: true }); }}>Clear</button>
        </>}
      </footer>
    </section>}
  </div>;
}

const host = document.createElement('div');
document.body.append(host);
createRoot(host).render(<Chat/>);
