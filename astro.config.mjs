import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

import { renderPortraits } from './portrait-render.mjs';

await renderPortraits();

export default defineConfig({
  integrations: [react()],
});
