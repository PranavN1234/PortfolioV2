import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

import { renderPortraits } from './portrait-render.mjs';

await renderPortraits();

export default defineConfig({
  integrations: [react(), {
    name: 'local-chat',
    hooks: {
      'astro:config:setup'({ command, injectRoute }) {
        if (command === 'dev') {
          injectRoute({ pattern: '/api/chat', entrypoint: './src/chat/endpoint.ts', prerender: false });
        }
      },
    },
  }],
});
