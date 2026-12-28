import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

import { renderPortraits } from './portrait-render.mjs';

await renderPortraits();

const productionChat = process.env.CHAT_BUILD === 'production';
const worker = productionChat || process.env.CHAT_BUILD === 'worker';
const knowledge = worker || process.env.CHAT_KB === '1';
let adapter, approved = [];
if (worker) {
  const { default: cloudflare } = await import('@astrojs/cloudflare');
  adapter = cloudflare({ configPath: productionChat ? './wrangler.production.json' : './wrangler.chat.json', remoteBindings: false,
    imageService: 'compile', prerenderEnvironment: 'node' });
  const { snapshot } = await import('./src/knowledge/snapshot.ts');
  const { importSnapshot } = await import('./src/knowledge/github.ts');
  const records = importSnapshot(snapshot, new Map());
  approved = [{ schemaVersion: 1, subject: 'Pranav Iyer', records }];
}

export default defineConfig({
  output: 'static',
  outDir: productionChat ? './out/production' : worker ? './out/chat-worker' : './dist',
  adapter,
  session: false,
  vite: { define: { PRODUCTION_CHAT: JSON.stringify(productionChat), APPROVED_CONTENT: JSON.stringify(approved) } },
  integrations: [react(), {
    name: 'local-chat',
    hooks: {
      'astro:config:setup'({ command, injectRoute, injectScript }) {
        if (worker || command === 'dev') {
          injectScript('page', productionChat
            ? "import('/src/chat/preview.tsx');"
            : `if (new URLSearchParams(location.search).get('chat') === '${knowledge ? 'knowledge' : 'preview'}') import('/src/chat/preview.tsx');`);
          injectRoute({ pattern: '/api/chat', entrypoint: worker ? './src/chat/worker-route.ts' : './src/chat/endpoint.ts', prerender: false });
        }
      },
    },
  }],
});
