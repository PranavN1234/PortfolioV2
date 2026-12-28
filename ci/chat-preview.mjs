import assert from 'node:assert/strict';
import { dev } from 'astro';
import { chromium } from 'playwright-core';

const server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error', devToolbar: { enabled: false } });
const origin = 'http://127.0.0.1:' + server.address.port;
try {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const width of [390, 1440]) {
      const phone = width === 390;
      const page = await browser.newPage({
        viewport: { width, height: phone ? 844 : 900 },
        isMobile: phone, hasTouch: phone, reducedMotion: phone ? 'reduce' : 'no-preference',
      });
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('request', req => {
        if (req.url().includes('/api/chat')) errors.push('Unexpected chat request');
      });
      const button = name => page.getByRole('button', { name, exact: true });
      const launch = button('Ask about Pranav');
      const panel = page.getByRole('region', { name: 'Ask about Pranav' });
      const input = panel.getByRole('textbox');
      const ask = async text => {
        await input.fill(text);
        await input.press('Enter');
      };
      await page.goto(origin);
      await page.waitForSelector('.wave:enabled');
      assert.equal(await launch.count(), 0);
      await page.goto(origin + '/?chat=preview');
      await page.waitForSelector('.wave:enabled');
      assert.equal(await launch.count(), 0);
      for (const section of ['journey', 'publications', 'engineering', 'baking', 'contact']) {
        await page.evaluate(id => { location.hash = id; }, section);
        await page.waitForSelector('.section-dock:not([hidden])');
        await page.waitForFunction(() => {
          const box = document.querySelector('.chat-launch')?.getBoundingClientRect();
          return box && box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight;
        });
        await page.waitForFunction(id => document.querySelector('a[aria-current="location"]')?.hash === '#' + id, section);
        const before = await page.evaluate(() => scrollY);
        const indicator = launch.locator('svg');
        const bubble = await indicator.boundingBox();
        const avatar = await page.locator('.dock-character').boundingBox();
        assert.ok(bubble && avatar && bubble.x + bubble.width <= avatar.x, section);
        if (phone) await indicator.tap();
        else { await launch.focus(); await page.keyboard.press('Enter'); }
        await panel.waitFor();
        assert.ok(await panel.evaluate(el => el.contains(document.activeElement)));
        await page.waitForSelector('.chat-frames.loaded');
        if (section === 'publications') {
          await button('Who wrote this paper?').click();
          await panel.getByRole('link', { name: /Read the paper/ }).waitFor();
          await page.waitForTimeout(1500);
          await page.screenshot({path: 'out/chat-' + width + '.png'});
          assert.match(await panel.innerText(), /Pranav Narayan/);
          await button('Clear').click();
        }
        await page.keyboard.press('Escape');
        await panel.waitFor({ state: 'hidden' });
        await page.waitForFunction(() => document.activeElement?.matches('.chat-launch'));
        assert.ok(Math.abs(await page.evaluate(() => scrollY) - before) < 2, section);
      }
      await launch.click();
      const frame = () => page.locator('.chat-frames').evaluate(el => el.style.transform);
      const rest = await frame();
      await button('How does the avatar wave?').click();
      await page.waitForTimeout(950);
      assert.equal(await frame() === rest, phone, 'Only reduced motion should stay still');
      const citation = panel.getByRole('link').first();
      await citation.waitFor();
      assert.ok((await citation.getAttribute('href')).endsWith('/src/components/Portrait.tsx'));
      assert.equal(await citation.getAttribute('target'), '_blank');
      await ask('Tell me more');
      await panel.getByText(/explore the details/).waitFor();
      await ask('/error');
      await button('Retry').click();
      await citation.waitFor();
      await button('History').click();
      assert.equal(await panel.locator('li').count(), 3);
      await button('Back').click();
      await ask('/limit');
      await button('Retry').waitFor();
      await ask('x'.repeat(1000));
      await button('Stop').click();
      await button('Retry').click();
      await button('Clear').click();
      // Let the canceled timer's deadline pass before checking the empty conversation.
      await page.waitForTimeout(3000);
      assert.equal(await frame(), rest);
      assert.equal(await panel.locator('li, a').count(), 0);
      if (phone) await page.setViewportSize({ width, height: 420 });
      await ask('Unknown question');
      const contact = panel.getByRole('link', { name: 'Go to Contact' });
      await contact.waitFor();
      assert.ok(await input.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
      assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth));
      await contact.click();
      await panel.waitFor({ state: 'hidden' });
      await launch.click();
      assert.equal(await button('History').count(), 0);
      await button('Close chat').click();
      await launch.click();
      await page.getByRole('link', { name: 'Pranav Iyer home' }).click();
      await panel.waitFor({ state: 'hidden' });
      assert.equal(await launch.count(), 0);
      assert.deepEqual(errors, []);
      console.log(width + 'px passed entry, focus, citations, retry, cancel, clear and exit');
      await page.close();
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.stop();
}
