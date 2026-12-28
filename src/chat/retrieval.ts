import type { ChatRequest, ChatServices, Evidence } from './handler.ts';
import { createKnowledge, words } from '../knowledge/service.ts';

const followUps = new Set(['who wrote it', 'who wrote this paper', 'when was it published', 'tell me more']);

function lookup({ question, history }: ChatRequest, kb: ReturnType<typeof createKnowledge>): Evidence[] | 'ambiguous' {
  const prompt = words(question).join(' ');
  const authors = prompt === 'who wrote it' || prompt === 'who wrote this paper';
  const year = prompt === 'when was it published';
  const topic = followUps.has(prompt)
    ? history.findLast(turn => turn.role === 'user' && !followUps.has(words(turn.content).join(' ')))?.content
    : question;
  const matches = kb.search(topic ?? '');
  if (matches.length > 1) return 'ambiguous';
  const match = matches[0];
  if (!match) return [];
  const text = authors ? match.authors?.join(', ') : year ? match.year?.toString() : match.title + ' — ' + match.text;
  return text ? [{ id: match.id, text, source: { revision: match.revision, url: match.sources[0].url } }] : [];
}

export function knowledgeServices(read: () => Promise<unknown[]>): ChatServices {
  const kb = createKnowledge();
  return {
    async lookup(input, signal) {
      const files = await read();
      signal.throwIfAborted();
      kb.refresh(files);
      return lookup(input, kb);
    },
    async respond(_input, evidence) {
      return evidence[0]?.text ?? 'I don’t have verified information on that. Try Contact.';
    },
  };
}
