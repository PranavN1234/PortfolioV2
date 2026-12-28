import { sourceId, type KnowledgeItem } from './types.ts';

export type Version = { revision: number; fingerprint: string };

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
  check(source.revision === undefined || typeof source.revision === 'string');
  return { url: url.href, revision: source.revision };
}

// Validate the whole snapshot before advancing any revision. Keep no fallback passages.
export function importSnapshot(files: unknown[], versions: Map<string, Version>) {
  const next = new Map<string, Version>();
  const passages: KnowledgeItem[] = [];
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
      const links = sources.map(link);
      const url = links[0].url;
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
      const { publishedAt, relatedIds = [], tags = [], authors, year } = row;
      if (publishedAt !== undefined) {
        check(typeof publishedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(publishedAt));
        check(new Date(publishedAt).toISOString().slice(0, 10) === publishedAt);
      }
      check(Array.isArray(relatedIds) && relatedIds.every(v => typeof v === 'string' && sourceId.test(v)));
      check(Array.isArray(tags));
      check(authors === undefined || (Array.isArray(authors) && authors.length));
      check(year === undefined || (typeof year === 'number' && Number.isInteger(year)));
      const optional = (value: unknown) => value === undefined ? undefined : plain(value);
      passages.push({
        id, revision, status, kind: optional(row.kind) ?? 'project',
        title: plain(row.title), text: plain(row.text), sources: links,
        publishedAt, relatedIds: [...relatedIds], tags: tags.map(plain),
        authors: authors?.map(plain), year, venue: optional(row.venue),
        pages: optional(row.pages), doi: optional(row.doi),
      });
    }
  }
  // A removed ID needs a newer revision to reappear.
  for (const [id, prior] of versions) {
    if (!next.has(id)) next.set(id, { revision: prior.revision, fingerprint: '' });
  }
  for (const [id, version] of next) versions.set(id, version);
  const approved = new Set(passages.map(p => p.id));
  for (const item of passages) item.relatedIds = item.relatedIds.filter(id => approved.has(id));
  return passages;
}
