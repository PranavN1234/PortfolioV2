import { dev } from 'astro';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

process.env.CHAT_KB = '1';
delete process.env.CHAT_BUILD;
const server = await dev({ server: {host:'127.0.0.1', port:0}, logLevel:'error', devToolbar:{enabled:false} });
try {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const width of [390,1440]) {
      const page = await browser.newPage({viewport:{width, height:850}, reducedMotion:'reduce'});
      page.setDefaultTimeout(12000);
      const url = 'http://127.0.0.1:' + server.address.port + '/?chat=knowledge';
      const button = name => page.getByRole('button',{name,exact:true});
      const open = button('Ask about Pranav');
      await page.goto(url);
      await page.waitForSelector('.wave:enabled');
      assert.equal(await open.count(),0);
      await page.evaluate(()=>{location.hash='journey'});
      await open.click();
      const panel = page.getByRole('region',{name:'Ask about Pranav'});
      const input = panel.getByRole('textbox');
      const response = page.waitForResponse(r=>r.url().endsWith('/api/chat'));
      await button('Tell me about your Amazon experience').click();
      assert.equal((await response).status(),200);
      await panel.getByText(/Growth Advisor/).waitFor();
      assert.match(await panel.getByRole('link').getAttribute('href'), /github.com\/PranavN1234/);
      await input.fill('What is your salary?');
      await input.press('Enter');
      await panel.getByText(/verified information/).waitFor();
      await input.press('Escape');
      await page.evaluate(()=>{location.hash='publications'});
      await page.waitForSelector('a[href="#publications"][aria-current]', {state:"attached"});
      await open.click();
      await button('Who wrote it?').click();
      await panel.getByText(/Pranav Narayan/).waitFor();
      assert.match(await panel.getByRole('link').getAttribute('href'), /doi.org/);
      console.log(width, 'passed approved facts, abstention and selected publication');
      await page.close();
    }
  } finally { await browser.close(); }
} finally { await server.stop(); }
