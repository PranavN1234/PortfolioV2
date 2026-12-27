import { sourceId, type ChatRequest, type ChatServices, type Evidence } from './handler.ts';

type Passage = Evidence & { authors?: string; year?: number };
type Version = { revision: number; fingerprint: string };

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('Invalid knowledge snapshot');
}

function object(value: unknown): asserts value is Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value));
}

function plain(value: unknown): string {
  check(typeof value === 'string' && value.trim() && !/https?:|[<>]/i.test(value));
  return value.trim().replace(/\s+/g, ' ');
}

function link(source: unknown) {
  object(source);
  check(typeof source.url === 'string');
  const url = new URL(source.url);
  check(url.protocol === 'https:' && !url.username && !url.password && !url.port);
  check(['github.com', 'www.linkedin.com', 'doi.org', 'api.crossref.org'].includes(url.hostname));
  check(url.pathname !== '/' && !url.search && !url.hash);
  return url.href;
}

// Validate the whole snapshot before advancing any revision. Keep no fallback passages.
function importSnapshot(files: unknown[], versions: Map<string, Version>) {
  const next = new Map<string, Version>();
  const passages: Passage[] = [];
  for (const file of files) {
    object(file);
    check(file.schemaVersion === 1 && file.subject === 'Pranav Iyer' && Array.isArray(file.records));
    for (const row of file.records) {
      object(row);
      const { id, revision, status, sources } = row;
      check(typeof id === 'string' && sourceId.test(id));
      check(typeof revision === 'number' && Number.isSafeInteger(revision) && revision > 0);
      check(status === 'approved' || status === 'pending_review' || status === 'revoked');
      check(Array.isArray(sources) && sources.length);
      const [url] = sources.map(link);
      if (id.startsWith('doi-')) {
        check(url.toLowerCase() === 'https://doi.org/' + id.slice(4));
      }
      const text = plain(row.title) + ' — ' + plain(row.text);
      check(text.length <= 1000);
      const fingerprint = JSON.stringify(row);
      const prior = versions.get(id);
      check(!prior || revision > prior.revision || fingerprint === prior.fingerprint);
      if (next.has(id)) {
        check(next.get(id)?.fingerprint === fingerprint);
        continue;
      }
      next.set(id, { revision, fingerprint });
      if (status !== 'approved') continue;
      const passage: Passage = { id, text, source: { revision, url } };
      if (row.authors !== undefined) {
        check(Array.isArray(row.authors) && row.authors.length);
        passage.authors = row.authors.map(plain).join(', ');
      }
      if (row.year !== undefined) {
        check(typeof row.year === 'number' && Number.isInteger(row.year));
        passage.year = row.year;
      }
      passages.push(passage);
    }
  }
  for (const [id, version] of next) versions.set(id, version);
  return passages;
}

function words(text: string) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

const filler = new Set(words(
  'a an the is are was did does what which tell me about his he at in on of for do pranav iyer',
));
const followUps = new Set(['who wrote it', 'when was it published', 'tell me more']);

function terms(text: string) {
  return words(text).filter(word => !filler.has(word)).map(word => word === 'uses' ? 'use' : word);
}

function lookup({ question, history }: ChatRequest, passages: Passage[]): Evidence[] | 'ambiguous' {
  const prompt = words(question).join(' ');
  const authors = prompt === 'who wrote it';
  const year = prompt === 'when was it published';
  const topic = followUps.has(prompt)
    ? history.findLast(turn => turn.role === 'user' && !followUps.has(words(turn.content).join(' ')))?.content
    : question;
  const query = terms(topic ?? '');
  if (!query.length) return [];
  const matches = passages.filter(passage => {
    const tokens = new Set(terms(passage.text));
    return query.every(term => tokens.has(term));
  });
  if (matches.length > 1) return 'ambiguous';
  const match = matches[0];
  if (!match) return [];
  const text = authors ? match.authors : year ? match.year?.toString() : match.text;
  return text ? [{ id: match.id, text, source: match.source }] : [];
}

export function knowledgeServices(read: () => Promise<unknown[]>): ChatServices {
  const versions = new Map<string, Version>();
  return {
    async lookup(input, signal) {
      const files = await read();
      signal.throwIfAborted();
      return lookup(input, importSnapshot(files, versions));
    },
    async respond(_input, evidence) {
      return evidence[0]?.text ?? 'I don’t have verified information on that. Try Contact.';
    },
  };
}
