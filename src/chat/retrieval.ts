import type { ChatRequest, ChatServices, Evidence } from './handler.ts';
import { createKnowledge, words } from '../knowledge/service.ts';

const followUps = new Set(['who wrote it', 'who wrote this paper', 'when was it published', 'tell me more']);

type Knowledge = ReturnType<typeof createKnowledge>;

function normalize(question: string) {
  return words(question).join(' ')
    .replace(/^(?:hi|hey|hello) (?:pranav )?/, '')
    .replace(/^(?:please )?(?:can|could|would|will) you (?:please )?/, '')
    .replace(/ please$/, '')
    .replace(/^(?:tell me about|show me|describe|explain|give me an overview of) /, '')
    .replace(/^(?:your|pranav s|his) /, '');
}

// Match whole requests only. Never turn e.g. "Amazon salary" into "Amazon".
function overview(prompt: string, kb: Knowledge) {
  let kinds: string[];
  if (/^(hi|hey|hello|pranav|who (are you|is pranav(?: iyer)?)|yourself|introduce yourself|background|what do you do)$/.test(prompt)) {
    kinds = ['work', 'education', 'project'];
  } else if (/^(work|work experience|experience|career|job|where (?:do you work|have you worked|does pranav work)|what is your job)$/.test(prompt)) {
    kinds = ['work'];
  } else if (/^(education|school|degrees|where did you (?:study|go to (?:school|college))|what did you study)$/.test(prompt)) {
    kinds = ['education'];
  } else if (/^(projects|some projects|what (?:projects )?have you (?:built|worked on)|what are your projects)$/.test(prompt)) {
    kinds = ['project'];
  } else if (/^(publications|papers|research|research papers|what have you published)$/.test(prompt)) {
    kinds = ['publication'];
  } else return;

  const records = kinds.flatMap(kind => kb.getByType(kind).slice(0, kinds.length > 1 ? 1 : 3));
  return records.filter(row => row.title.length <= 260).map(row => ({
    id: row.id, text: row.title, overview: true,
    source: { revision: row.revision, url: row.sources[0].url },
  }));
}

function lookup({ question, history }: ChatRequest, kb: Knowledge): Evidence[] | 'ambiguous' {
  const prompt = words(question).join(' ');
  const authors = prompt === 'who wrote it' || prompt === 'who wrote this paper';
  const year = prompt === 'when was it published';
  const topic = followUps.has(prompt)
    ? history.findLast(turn => turn.role === 'user' && !followUps.has(words(turn.content).join(' ')))?.content
    : question;
  const query = normalize(topic ?? '');
  if (!authors && !year) {
    const examples = overview(query, kb);
    if (examples) return examples;
  }
  const study = query.match(/^what did you study at (.+)$/);
  const work = query.match(/^(?:what did you work on at|work at|role at|experience at) (.+)$/);
  const kind = study ? 'education' : work ? 'work' : undefined;
  const matches = kb.search(study?.[1] ?? work?.[1] ?? query)
    .filter(row => !kind || row.kind === kind);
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
      if (evidence[0]?.overview) {
        return 'From Pranav’s portfolio — ' + evidence.map(item => item.text).join(' • ') +
          '. Ask about any of these by name.';
      }
      return evidence[0]?.text ?? 'I don’t have verified information on that. Try Contact.';
    },
  };
}
