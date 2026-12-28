import type { ChatRequest, ChatResponse } from './handler.ts';

export async function askKnowledge(input: ChatRequest, signal: AbortSignal) {
  const response = await fetch('/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input), signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    cache: 'no-store', redirect: 'error',
  });
  if (response.status === 429) return 'limited';
  if (!response.ok) throw new Error('Chat unavailable');
  const result: ChatResponse = await response.json();
  if (!('answer' in result) || typeof result.answer !== 'string') throw new Error('Invalid answer');
  const source = result.citations?.[0];
  if (source && (!result.sources.includes(source.id) || new URL(source.url).protocol !== 'https:')) {
    throw new Error('Invalid citation');
  }
  return { text: result.answer, url: source?.url, label: 'Source' };
}
