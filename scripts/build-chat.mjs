import { build } from 'astro';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

// Keep a Worker preview build from redirecting a subsequent normal Wrangler deploy.
const pointer = '.wrangler/deploy/config.json';
const generated = resolve('out/chat-worker/server/wrangler.json');
if (existsSync(pointer)) {
  throw new Error('Build in a clean checkout. A Wrangler deploy redirect already exists.');
}
process.env.CHAT_BUILD = 'worker';
try {
  await build({});
} finally {
  if (existsSync(pointer)) {
    const { configPath } = JSON.parse(readFileSync(pointer, 'utf8'));
    if (resolve('.wrangler/deploy', configPath) === generated) rmSync(pointer);
  }
}
