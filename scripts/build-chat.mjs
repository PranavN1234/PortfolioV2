import { build } from 'astro';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

// Keep a Worker preview build from redirecting a subsequent normal Wrangler deploy.
const pointer = '.wrangler/deploy/config.json';
const production = process.argv[2] === '--production';
const generated = resolve(production ? 'out/production' : 'out/chat-worker', 'server/wrangler.json');
if (existsSync(pointer)) {
  throw new Error('Build in a clean checkout. A Wrangler deploy redirect already exists.');
}
process.env.CHAT_BUILD = production ? 'production' : 'worker';
try {
  await build({});
} finally {
  if (existsSync(pointer)) {
    const { configPath } = JSON.parse(readFileSync(pointer, 'utf8'));
    if (resolve('.wrangler/deploy', configPath) === generated) rmSync(pointer);
  }
}
