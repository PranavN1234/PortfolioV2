import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const config = JSON.parse(readFileSync('out/chat-worker/server/wrangler.json'));
assert.equal(config.name, 'portfoliov2-chat-preview');
assert.equal(config.vars.CHATBOT_ENABLED, 'false');
const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage({reducedMotion:'reduce'});
  const launcher = page.getByRole('button', {name:'Ask about Pranav', exact:true});
  for (const query of ['?chat=knowledge', '?chat=preview', '']) {
    await page.goto('http://127.0.0.1:8891/' + query, {waitUntil:'networkidle'});
    await page.waitForSelector('.wave:enabled');
    await page.evaluate(() => { location.hash = 'journey'; });
    await page.waitForSelector('a[href="#journey"][aria-current]', {state:'attached'});
    if (query === '?chat=knowledge') await launcher.waitFor();
    else assert.equal(await launcher.count(), 0);
  }
  console.log('Worker preview launcher requires the knowledge query');
} finally { await browser.close(); }
