import type { APIRoute } from 'astro';
import { handleChat, type ChatServices } from './handler.ts';

export const prerender = false;

const mock: ChatServices = {
  async lookup({ question }) {
    return question === 'What color is the demo?'
      ? [{ id: 'fixture-1', text: 'The demo is teal.' }]
      : [];
  },
  async respond(_input, evidence) {
    return evidence[0]?.text ?? 'No demo evidence available.';
  },
};

export const POST: APIRoute = async ({ request }) => {
  if (import.meta.env.CHAT_KB === '1') {
    const { snapshot } = await import('../knowledge/snapshot.ts');
    const { knowledgeServices } = await import('./retrieval.ts');
    return handleChat(request, knowledgeServices(async () => snapshot));
  }
  return handleChat(request, import.meta.env.CHAT_MOCK === '1' ? mock : undefined);
};
