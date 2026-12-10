import assert from 'node:assert/strict';
import { mkdirSync, readdirSync } from 'node:fs';
import { relative, join } from 'node:path';
import { preview } from 'astro';
import { chromium } from 'playwright-core';

const expected = new Set(['_headers', 'index.html', 'avatar/rest.webp', 'avatar/pranav.glb']);
for (const entry of readdirSync('dist', { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory()) continue;
  const path = relative('dist', join(entry.parentPath, entry.name)).split('\\').join('/');
  assert.ok(entry.isFile() && (expected.delete(path) || /^_astro\/[\w-]+\.[\w-]+\.(js|css|svg|png|webp)$/.test(path)),
    `Unexpected website output: ${path}`);
}
assert.equal(expected.size, 0, `Missing website output: ${[...expected].join(', ')}`);

const server = await preview({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
const origin = `http://127.0.0.1:${server.port}`;
mkdirSync('out/home', { recursive: true });
try {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    for (const width of [390, 1440]) {
      for (const mode of ['static', 'reduced', 'interactive', 'failed-wave']) {
        const page = await browser.newPage({
          viewport: { width, height: width === 390 ? 605 : 598 },
          javaScriptEnabled: mode !== 'static',
          reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference',
        });
        const failures = [];
        const requests = [];
        page.on('pageerror', error => failures.push(error.message));
        page.on('response', response => {
          if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
        });
        page.on('request', request => requests.push(request.url()));
        if (mode !== 'interactive') await page.route('**/wave.*.webp', route => route.abort());
        if (mode === 'failed-wave') await page.route('**/equip.*.webp', route => route.abort());
        assert.equal((await page.goto(origin)).status(), 200);
        await page.getByRole('heading', { level: 1, name: 'Hey, I’m Pranav.' }).waitFor();
        const portrait = page.getByRole('img', { name: 'Portrait of Pranav Iyer' });
        assert.ok(await portrait.evaluate(image => image.complete && image.naturalWidth > 0), 'Still portrait failed to load');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        for (const name of ['My journey', 'Engineering']) {
          const link = page.locator('.explore a').filter({ hasText: name });
          assert.equal(await link.getAttribute('aria-disabled'), name === 'Engineering' ? 'true' : null);
          assert.equal(await link.getAttribute('href'), name === 'Engineering' ? null : '#journey');
          const box = await link.boundingBox();
          assert.ok(box.y + box.height < (width === 390 ? 605 : 598), `${name} must be visible before scrolling`);
        }
        assert.ok(requests.every(url => !/(wave|equip)\.[^/]+\.webp$|\.glb$/.test(url)), 'Wave assets downloaded before activation');
        assert.equal(await page.locator('#journey').isVisible(), false, 'Home must be a separate view');
        if (mode === 'static') {
          await page.keyboard.press('Tab');
          await page.keyboard.press('Enter');
          assert.equal(new URL(page.url()).hash, '#home');

        } else {
          const wave = page.getByRole('button', { name: 'Wave hello' });
          await wave.waitFor();
          await page.waitForFunction(() => !document.querySelector('.wave').disabled);
          if (mode === 'interactive') await page.screenshot({ path: `out/home/${width}-rest.png` });
          if (mode === 'interactive') {
            await portrait.hover();
            await page.locator('.portrait-canvas:not([hidden])').waitFor({ timeout: 8000 });
            await page.getByRole('status').filter({ hasText: 'wave has finished' }).waitFor();
            await page.mouse.move(0, 0);
          }
          await wave.focus();
          await page.keyboard.press('Enter');
          if (mode === 'interactive') {
            await page.locator('.portrait-canvas:not([hidden])').waitFor();
            await page.waitForTimeout(650);
            await page.screenshot({ path: `out/home/${width}-wave.png` });
            await page.getByRole('status').filter({ hasText: 'wave has finished' }).waitFor();
            assert.equal(await page.locator('.portrait-canvas').getAttribute('hidden'), '');
          } else if (mode === 'reduced') {
            await page.getByRole('status').filter({ hasText: 'Reduced motion' }).waitFor();
            assert.ok(requests.every(url => !/(wave|equip)\.[^/]+\.webp$|\.glb$/.test(url)));
          } else {
            await page.getByRole('status').filter({ hasText: 'unavailable' }).waitFor();
            assert.ok(await portrait.isVisible());
          }
          if (width === 390) {
            await page.getByText('Menu', { exact: true }).click();
            await page.locator('.mobile-menu').locator('a').filter({ hasText: 'Engineering' }).waitFor();
            await page.getByText('Menu', { exact: true }).click();
          }
        }

        await page.mouse.wheel(0, 1500);
        await page.keyboard.press('End');
        await page.waitForTimeout(350); // Let the browser finish its native scroll before navigating.
        assert.equal(await page.locator('#journey').isVisible(), false, 'Scrolling into Journey');
        await page.evaluate(() => scrollTo(0, 0));
        if (mode === 'interactive') {
          // One viewport leaves during a raised greeting, the other from rest.
          if (width === 390) {
            await page.getByRole('button', { name: 'Wave hello' }).click();
            await page.waitForFunction(() => parseInt(document.querySelector('.frame-count').textContent) >= 7);
          }
          await page.evaluate(() => {
            const panels = document.querySelectorAll('main > section');
            window.sawOverlap = false;
            function sample() {
              if ([...panels].every(panel => panel.getClientRects().length)) window.sawOverlap = true;
              if (document.documentElement.dataset.view === 'home') requestAnimationFrame(sample);
            }
            sample();
          });
        }

        const journeyLink = page.getByRole('link', { name: 'My journey' });
        await journeyLink.click();
        if (mode === 'interactive') {
          await page.locator('.equip-canvas:visible').waitFor();
          await page.waitForTimeout(460);
          assert.ok(await page.locator('.equip-canvas').evaluate(canvas => canvas.width === 320 && canvas.height === 400));
          assert.equal(await page.locator('#journey').isVisible(), false);
          await page.screenshot({ path: `out/home/${width}-journey-transition.png` });
        }
        await page.waitForURL('**/#journey');
        const map = page.getByRole('radiogroup', { name: 'Journey stations' });
        await map.waitFor();
        assert.equal(await page.locator('#home').isVisible(), false);
        if (mode === 'interactive') assert.equal(await page.evaluate(() => window.sawOverlap), false);
        const mapY = (await map.boundingBox()).y;
        await page.getByRole('heading', { name: 'NYU Tandon', exact: true }).waitFor();
        if (mode !== 'static') await page.locator('.portrait-character').waitFor({ state: 'hidden' });
        if (mode === 'interactive') await page.screenshot({ path: `out/home/${width}-journey.png` });
        const selectedCard = page.locator('.station-card:visible');
        for (const id of ['bank', 'it', 'amazon', 'vit', 'nyu']) {
          const radio = map.locator(`input[value="${id}"]`);
          await radio.check();
          assert.equal(await selectedCard.getAttribute('id'), 'card-' + id);
          assert.equal(await selectedCard.count(), 1);
          assert.ok(await selectedCard.locator('img').evaluate(async image => {
            await image.decode();
            return image.naturalWidth > 0;
          }));
          assert.ok((await selectedCard.locator('.station-date').textContent()).length > 0);
          assert.ok(Math.abs((await map.boundingBox()).y - mapY) < 1, `Map shifted on ${id}: initial ${mapY}, now ${(await map.boundingBox()).y}, scroll ${await page.evaluate(() => scrollY)}`);
        }
        assert.equal(await map.locator('.station-label small').first().isVisible(), width > 640);
        await map.locator('input[value="nyu"]').focus();
        await page.keyboard.press('ArrowLeft');
        assert.equal(await selectedCard.getAttribute('id'), 'card-vit');
        if (mode !== 'static') {
          await map.locator('input[value="it"]').check();
          await selectedCard.getByRole('button', { name: /My studies/ }).click();
          assert.equal(await selectedCard.getAttribute('id'), 'card-nyu');
          await selectedCard.getByRole('button', { name: /My work/ }).click();
          assert.equal(await selectedCard.getAttribute('id'), 'card-it');
        }
        if (mode === 'reduced' || mode === 'static') {
          assert.ok(requests.every(url => !/equip\.[^/]+\.webp$/.test(url)));
        }
        await page.getByRole('link', { name: 'Pranav Iyer home' }).click();
        await page.waitForURL('**/#home');
        await portrait.waitFor();
        assert.equal(await map.isVisible(), false);
        await page.goBack();
        await map.waitFor();
        await page.goForward();
        await portrait.waitFor();
        await page.goto(origin + '/#journey');
        await map.waitFor();
        assert.equal(await portrait.isVisible(), false);
        if (mode === 'interactive') {
          await page.getByRole('link', { name: 'Pranav Iyer home' }).click();
          await portrait.waitFor();
          if (width === 390) await page.locator('.mobile-menu summary').click();
          const nav = page.getByRole('navigation', { name: 'Portfolio' });
          await nav.getByRole('link', { name: 'Journey', exact: true }).click();
          await page.goBack();
          await portrait.waitFor();
          await page.waitForTimeout(1100);
          assert.equal(await map.isVisible(), false, 'History must cancel a pending departure');
        }
        assert.deepEqual(failures, []);
        await page.close();
        console.log(`Home ${width}px ${mode} passed`);
      }
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.stop();
}
