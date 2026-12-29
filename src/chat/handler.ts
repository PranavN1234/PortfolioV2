type Turn = { role: 'user' | 'assistant'; content: string };
export type ChatRequest = { question: string; history: Turn[] };
type Citation = { id: string; revision: number; url: string };
export type Evidence = { overview?: boolean; id: string; text: string; source?: { revision: number; url: string } };
import { sourceId } from '../knowledge/types.ts';
export { sourceId };
export interface ChatServices {
  lookup(input: ChatRequest, signal: AbortSignal): Promise<Evidence[] | 'ambiguous'>;
  respond(input: ChatRequest, evidence: readonly Evidence[], signal: AbortSignal): Promise<string>;
}

export class Limited extends Error {}

const errors = {
  limited: 429,
  disabled: 503, invalid_input: 400, too_large: 413, unsupported_media: 415,
  cancelled: 499, timeout: 504, unavailable: 502,
} as const;
export type ChatResponse = { answer: string; clarify?: boolean; sources: string[]; citations?: Citation[] } | { error: keyof typeof errors };

function reply(body: ChatResponse) {
  return Response.json(body, {
    status: 'error' in body ? errors[body.error] : 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function validText(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 1000 && value.trim().length > 0;
}

function parse(value: unknown): ChatRequest | null {
  if (!value || typeof value !== 'object' || !('question' in value) || !validText(value.question)) {
    return null;
  }
  const history = 'history' in value ? value.history : [];
  if (!Array.isArray(history) || history.length > 6) return null;
  const turns: Turn[] = [];
  for (const turn of history) {
    if (!turn || !['user', 'assistant'].includes(turn.role) || !validText(turn.content)) return null;
    turns.push({ role: turn.role, content: turn.content });
  }
  return { question: value.question.trim(), history: turns };
}

async function readInput(request: Request): Promise<ChatRequest | Response> {
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    return reply({ error: 'unsupported_media' });
  }
  const reader = request.body?.getReader();
  if (!reader) return reply({ error: 'invalid_input' });
  const buffer = new Uint8Array(8192);
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > buffer.length) {
        void reader.cancel().catch(() => {});
        return reply({ error: 'too_large' });
      }
      buffer.set(value, size);
      size += value.length;
    }
    const json = new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, size));
    return parse(JSON.parse(json)) ?? reply({ error: 'invalid_input' });
  } catch {
    return reply({ error: 'invalid_input' });
  }
}

export async function handleChat(request: Request, services?: ChatServices, timeoutMs = 3000) {
  if (!services) return reply({ error: 'disabled' });
  if (request.signal.aborted) return reply({ error: 'cancelled' });
  const input = await readInput(request);
  if (request.signal.aborted) return reply({ error: 'cancelled' });
  if (input instanceof Response) return input;

  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), timeoutMs);
  const signal = AbortSignal.any([request.signal, deadline.signal]);
  const cancelled = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  try {
    const evidence = await Promise.race([services.lookup(input, signal), cancelled]);
    signal.throwIfAborted();
    if (evidence === 'ambiguous') {
      return reply({ answer: 'Which project, role or publication do you mean?', clarify: true, sources: [] });
    }
    if (evidence.length > 4 || evidence.some(({ id }) => !sourceId.test(id))) {
      return reply({ error: 'unavailable' });
    }
    const sources = evidence.map(({ id }) => id);
    const citations = evidence.flatMap(({ id, source }) => source
      ? [{ id, revision: source.revision, url: source.url }] : []);
    const answer = await Promise.race([services.respond(input, evidence, signal), cancelled]);
    if (!validText(answer)) return reply({ error: 'unavailable' });
    return reply(citations.length ? { answer, sources, citations } : { answer, sources });
  } catch (error) {
    if (error instanceof Limited) return reply({ error: 'limited' });
    if (request.signal.aborted) return reply({ error: 'cancelled' });
    return reply({ error: deadline.signal.aborted ? 'timeout' : 'unavailable' });
  } finally {
    clearTimeout(timer);
  }
}
