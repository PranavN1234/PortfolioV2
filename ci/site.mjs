import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { relative, join } from 'node:path';
import { preview } from 'astro';
import { chromium } from 'playwright-core';

// Astro copies public/ verbatim. Check the actual artifact, including untracked inputs.
const expected = new Set(['_headers', 'index.html', 'avatar/rest.webp', 'avatar/pranav.glb']);
for (const entry of readdirSync('dist', { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory()) continue;
  const path = relative('dist', join(entry.parentPath, entry.name)).split('\\').join('/');
  assert.ok(entry.isFile() && (expected.delete(path) || /^_astro\/client\.[\w-]+\.js$/.test(path)),
    `Unexpected website output: ${path}`);
}
assert.equal(expected.size, 0, `Missing website output: ${[...expected].join(', ')}`);

const server = await preview({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
try {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, javaScriptEnabled: false });
      const requests = [];
      page.on('request', request => requests.push(request.url()));
      await page.route('**/*.glb', route => route.abort());
      const response = await page.goto(`http://127.0.0.1:${server.port}/`);
      assert.equal(response.status(), 200);
      assert.equal(await page.getByRole('main').getByRole('heading', { level: 1 }).innerText(), 'Pranav Iyer');
      const portrait = page.getByRole('img', { name: 'Portrait of Pranav Iyer' });
      assert.ok(await portrait.evaluate(image => image.naturalWidth > 0), 'Still portrait failed to load');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      assert.ok(requests.every(url => !new URL(url).pathname.endsWith('.glb')));
      const link = page.getByRole('link', { name: 'My projects on GitHub' });
      await page.keyboard.press('Tab');
      assert.ok(await link.evaluate(element => element === document.activeElement));
      const destination = 'https://github.com/PranavN1234';
      await page.route(destination, route => route.fulfill({ body: 'GitHub profile' }));
      await page.keyboard.press('Enter');
      await page.waitForURL(destination);
      await page.close();
      console.log(`Verified static introduction, portrait and keyboard link at ${width}px`);
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.stop();
}
