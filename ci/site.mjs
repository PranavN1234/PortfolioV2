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
        assert.equal((await page.goto(origin)).status(), 200);
        await page.getByRole('heading', { level: 1, name: 'Hey, I’m Pranav.' }).waitFor();
        const portrait = page.getByRole('img', { name: 'Portrait of Pranav Iyer' });
        assert.ok(await portrait.evaluate(image => image.complete && image.naturalWidth > 0), 'Still portrait failed to load');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        for (const name of ['My journey', 'Engineering']) {
          const link = page.locator('.explore a').filter({ hasText: name });
          assert.equal(await link.getAttribute('aria-disabled'), 'true');
          assert.equal(await link.getAttribute('href'), null);
          const box = await link.boundingBox();
          assert.ok(box.y + box.height < (width === 390 ? 605 : 598), `${name} must be visible before scrolling`);
        }
        assert.ok(requests.every(url => !url.endsWith('.webp') && !url.endsWith('.glb')), 'Wave assets downloaded before activation');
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
            await page.locator('canvas:not([hidden])').waitFor({ timeout: 8000 });
            await page.evaluate(() => scrollTo(0, 145));
            await page.waitForFunction(() => Number(document.querySelector('.transport').style.opacity) < 1);
            const held = await page.locator('.frame-count').textContent();
            await page.waitForTimeout(375); // Three timeline positions elapse during the wave.
            assert.equal(await page.locator('.frame-count').textContent(), held);
            await page.evaluate(() => scrollTo(0, 0));
            await page.waitForFunction(previous =>
              parseInt(document.querySelector('.frame-count').textContent) > parseInt(previous), held);
            await page.getByRole('status').filter({ hasText: 'wave has finished' }).waitFor();
            await page.mouse.move(0, 0);
          }
          await wave.focus();
          await page.keyboard.press('Enter');
          if (mode === 'interactive') {
            await page.locator('canvas:not([hidden])').waitFor();
            await page.waitForTimeout(650);
            await page.screenshot({ path: `out/home/${width}-wave.png` });
            await page.getByRole('status').filter({ hasText: 'wave has finished' }).waitFor();
            assert.equal(await page.locator('canvas').getAttribute('hidden'), '');
            await page.keyboard.press('Space');
            const counter = page.locator('.frame-count');
            const playhead = page.locator('.playhead');
            await page.waitForFunction(() => parseInt(document.querySelector('.frame-count').textContent) >= 3);
            await page.evaluate(() => scrollTo(0, 145));
            await page.waitForFunction(() => Number(document.querySelector('.transport').style.opacity) < 1);
            const frozenFrame = await counter.textContent();
            const frozenLeft = await playhead.evaluate(head => getComputedStyle(head).left);
            await page.getByRole('status').filter({ hasText: 'wave has finished' }).waitFor();
            assert.equal(await counter.textContent(), frozenFrame, 'Counter moved with the portrait off the line');
            assert.equal(await playhead.evaluate(head => getComputedStyle(head).left), frozenLeft,
              'Playhead moved with the portrait off the line');
            await page.evaluate(() => scrollTo(0, 0));
            await page.waitForFunction(() => document.querySelector('.frame-count').textContent.startsWith('01'));
          } else if (mode === 'reduced') {
            await page.getByRole('status').filter({ hasText: 'Reduced motion' }).waitFor();
            assert.ok(requests.every(url => !url.endsWith('.webp') && !url.endsWith('.glb')));
          } else {
            await page.getByRole('status').filter({ hasText: 'unavailable' }).waitFor();
            assert.ok(await portrait.isVisible());
          }
          if (width === 390) {
            await page.getByText('Menu', { exact: true }).click();
            await page.locator('.mobile-menu').locator('a').filter({ hasText: 'Engineering' }).waitFor();
            await page.getByText('Menu', { exact: true }).click();
          }
          await page.evaluate(() => scrollTo(0, 0));
          const rest = await portrait.boundingBox();
          await page.evaluate(() => scrollTo(0, 145));
          if (mode === 'reduced') {
            assert.equal((await portrait.boundingBox()).width, rest.width);
          } else {
            await page.waitForFunction(start => {
              const width = document.querySelector('.portrait-image').getBoundingClientRect().width;
              return width < start && width > 100;
            }, rest.width);
          }
          await page.locator('.scroll-review').scrollIntoViewIfNeeded();
          await page.waitForFunction(() => {
            const box = document.querySelector('.portrait-image').getBoundingClientRect();
            return Math.abs(box.right - (innerWidth - 20)) < 1 &&
              Math.abs(box.bottom - (innerHeight - 20)) < 1 && Math.abs(box.width - 100) < 1;
          });
          assert.equal(await page.locator('.transport').evaluate(group => group.inert), true);
          if (mode === 'interactive' || mode === 'reduced') await page.screenshot({ path: `out/home/${width}-${mode}-scroll.png` });
          if (mode === 'interactive') {
            // Sample the first visible animation frame against the miniature's resting portrait.
            const comparison = portrait.evaluate(image => new Promise(resolve => {
              const animated = document.querySelector('.portrait-canvas');
              const sample = document.createElement('canvas');
              sample.width = 80;
              sample.height = 100;
              const ctx = sample.getContext('2d', { willReadFrequently: true });
              function pixels(source) {
                ctx.fillStyle = '#fff4db';
                ctx.fillRect(0, 0, 80, 100);
                ctx.drawImage(source, 0, 0, 80, 100);
                return ctx.getImageData(0, 0, 80, 100).data;
              }
              const rest = pixels(image);
              const observer = new MutationObserver(() => {
                if (animated.hidden) return;
                observer.disconnect();
                const wave = pixels(animated);
                resolve(wave.reduce((sum, value, i) => sum + Math.abs(value - rest[i]), 0) / rest.length);
              });
              observer.observe(animated, { attributes: true, attributeFilter: ['hidden'] });
            }));
            await portrait.hover();
            await page.locator('canvas:not([hidden])').waitFor();
            const difference = await comparison;
            console.log(`Miniature at ${width}px: mean rest-to-wave channel difference ${difference.toFixed(2)} / 255`);
            assert.ok(difference < 5, `Rest-to-wave pixel difference: ${difference}`);
            await page.getByRole('status').filter({ hasText: 'wave has finished' }).waitFor();
          }
          await page.getByRole('link', { name: 'Back to Home' }).first().click();
          await page.waitForFunction(start =>
            Math.abs(document.querySelector('.portrait-image').getBoundingClientRect().width - start) < 1, rest.width);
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
