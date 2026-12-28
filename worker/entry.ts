import { DurableObject } from 'cloudflare:workers';
import { reserve } from '../src/chat/budget.ts';
export { default } from '@astrojs/cloudflare/entrypoints/server';

// One named object for the preview. No IPs, prompts or transcripts are stored.
export class ChatBudget extends DurableObject {
  async reserve() {
    return this.ctx.storage.transaction(async tx => {
      const next = reserve(await tx.get('counter'), Date.now());
      if (!next) return false;
      await tx.put('counter', next);
      return true;
    });
  }
}
