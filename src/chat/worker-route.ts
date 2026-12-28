import type { APIRoute } from 'astro';
import { workerChat, type Bindings } from './provider.ts';

declare const APPROVED_CONTENT: unknown[];
export const prerender = false;
export const POST: APIRoute = async ({request}) => {
  const { env } = await import('cloudflare:workers');
  return workerChat(request, env as Bindings, APPROVED_CONTENT);
};
