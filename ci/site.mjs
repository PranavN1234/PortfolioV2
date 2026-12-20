import { checkTracking } from './tracking.mjs';
import { checkGreetings, checkTouchGreetings } from './greetings.mjs';
import './portrait.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync } from 'node:fs';
import { relative, join } from 'node:path';
import { preview } from 'astro';
import { chromium } from 'playwright-core';
import { checkBaking, checkNarrowJournal } from './baking.mjs';
import { checkContact, checkNarrowContact } from './contact.mjs';

const expected = new Set(['_headers', 'index.html', 'avatar/rest.webp', 'avatar/pranav.glb']);
// Allow only the component entry scripts emitted by the interactive sections.
const componentScript = /^_astro\/(Engineering|Baking|Contact)\.astro_astro_type_script_index_0_lang\.[\w-]+\.js$/;
for (const entry of readdirSync('dist', { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory()) continue;
  const path = relative('dist', join(entry.parentPath, entry.name)).split('\\').join('/');
  assert.ok(entry.isFile() && (expected.delete(path) || componentScript.test(path)
    || /^_astro\/[\w-]+\.[\w-]+\.(js|css|svg|png|webp)$/.test(path)),
    `Unexpected website output: ${path}`);
}
assert.equal(expected.size, 0, `Missing website output: ${[...expected].join(', ')}`);

async function checkPanelEdges(left, right, label, last = left) {
  const [top, bottom, panel] = await Promise.all([left.boundingBox(), last.boundingBox(), right.boundingBox()]);
  const height = bottom.y + bottom.height - top.y;
  assert.ok(Math.abs(top.y - panel.y) < 1 && Math.abs(bottom.y + bottom.height - panel.y - panel.height) < 1,
    `${label} should align at both edges (${height}px and ${panel.height}px)`);
}

// Activating Baking used to recolor the whole document, including the sticky header.
async function checkPalette(page) {
  const colors = await page.evaluate(() => {
    const style = selector => getComputedStyle(document.querySelector(selector));
    return {
      page: style('html').backgroundColor,
      header: style('.site-header').backgroundColor,
      journey: style('.station-card').backgroundColor,
      publication: style('.paper-record').backgroundColor,
      heading: style('#baking-heading').color,
      accent: getComputedStyle(document.querySelector('#baking-heading'), '::after').backgroundColor,
    };
  });
  const ivory = 'rgb(255, 250, 239)';
  const vanilla = 'rgb(255, 244, 219)';
  assert.deepEqual(colors, {
    page: ivory, header: ivory, journey: vanilla, publication: vanilla,
    heading: 'rgb(33, 38, 33)', accent: 'rgb(174, 33, 66)',
  });
}

async function checkAvatarTransitions(browser, origin, width) {
  const page = await browser.newPage({ viewport: { width, height: 720 } });
  try {
    await page.goto(origin);
    const dock = page.locator('.section-dock');
    const jump = (id) => page.locator('#' + id).evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    const hold = (name) => dock.locator(`img[src*="${name}"]:visible`).waitFor({ timeout: 2100 });
    await page.evaluate(() => scrollTo(0, 40));
    const travel = page.locator('.equip-canvas');
    await travel.waitFor();
    const opacity = await travel.evaluate(canvas => Number(getComputedStyle(canvas).opacity));
    assert.ok(opacity > 0 && opacity < 1, 'Blend the initial backpack frame into the Home portrait');
    await page.locator('#journey').evaluate(section => {
      const header = document.querySelector('.site-header');
      const distance = section.getBoundingClientRect().top + scrollY - header.offsetHeight;
      scrollTo(0, distance * .81);
    });
    // Wait for the scroll handler to update the travelling canvas before sampling its box.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const approach = await travel.boundingBox();
    await jump('journey');
    await hold('hold.');
    const anchor = await dock.locator('img').boundingBox();
    for (const edge of ['x', 'y', 'width', 'height']) {
      assert.ok(Math.abs(approach[edge] - anchor[edge]) < 4, `Journey handoff shifted on ${edge} (${approach[edge]} to ${anchor[edge]} at ${width}px)`);
    }
    for (const [id, pose] of [['publications', 'glasses-still'], ['engineering', 'headphones-still'],
      ['baking', 'chef-hat-still'], ['contact', 'phone-still'], ['journey', 'hold.']]) {
      const start = performance.now();
      await jump(id);
      await hold(pose);
      console.log(`Avatar settled at ${id} in ${Math.round(performance.now() - start)} ms (${width}px)`);
      assert.deepEqual(await dock.locator('img').boundingBox(), anchor,
        `Avatar anchor changed at ${id} (viewport ${width}px)`);
    }
  } finally {
    await page.close();
  }
}

const server = await preview({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
const origin = `http://127.0.0.1:${server.port}`;
mkdirSync('out/home', { recursive: true });
try {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    await checkTracking(browser, origin);
    await checkGreetings(browser, origin);
    await checkTouchGreetings(browser, origin);
    for (const width of [390, 1440]) await checkAvatarTransitions(browser, origin, width);
    await checkNarrowContact(browser, origin);
    await checkNarrowJournal(browser, origin);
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
        if (mode === 'failed-wave') {
          await page.route('**/equip.*.webp', route => route.abort());
          await page.route('**/headphones.*.webp', route => route.abort());
          await page.route('**/chef-hat.*.webp', route => route.abort());
          await page.route('**/phone.*.webp', route => route.abort());
          await page.route('**/panna-cotta.*.webp', route => route.abort());
        }
        assert.equal((await page.goto(origin)).status(), 200);
        await page.getByRole('heading', { level: 1, name: 'Hey, I’m Pranav.' }).waitFor();
        await checkPalette(page);
        const portrait = page.getByRole('img', { name: 'Portrait of Pranav Iyer' });
        assert.ok(await portrait.evaluate(image => image.complete && image.naturalWidth > 0), 'Still portrait failed to load');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.ok(await page.locator('#journey').evaluate(section =>
          section.getBoundingClientRect().top >= innerHeight - 1), 'Journey peeks into the initial Home screen');
        assert.deepEqual(await page.locator('main > section').evaluateAll(nodes => nodes.map(el => el.id)),
          ['home', 'journey', 'publications', 'engineering', 'baking', 'contact']);
        for (const menu of ['.desktop-nav', '.mobile-menu']) {
          assert.deepEqual(await page.locator(menu + ' a[href]').evaluateAll(nodes => nodes.map(el => el.hash)),
            ['#journey', '#publications', '#engineering', '#baking', '#contact']);
        }
        const socials = page.getByRole('navigation', { name: 'Social profiles' });
        assert.deepEqual(await socials.getByRole('link').evaluateAll(links =>
          links.map(link => [link.getAttribute('aria-label'), link.getAttribute('href')])), [
          ['LinkedIn', 'https://www.linkedin.com/in/pranavniyer/'],
          ['GitHub', 'https://github.com/PranavN1234'],
        ]);
        for (const link of await socials.getByRole('link').all()) {
          const box = await link.boundingBox();
          assert.ok(box && box.width >= 44 && box.height >= 44 && box.y + box.height <=
            (width === 390 ? 605 : 598), 'Social links must have visible touch targets');
        }
        if (mode === 'interactive') {
          await socials.getByRole('link', { name: 'LinkedIn' }).focus();
          await page.keyboard.press('Tab');
          assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'GitHub');
          assert.ok(await page.evaluate(() => document.activeElement.matches(':focus-visible') &&
            getComputedStyle(document.activeElement).outlineStyle !== 'none'));
          await page.keyboard.press('Shift+Tab');
          assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'LinkedIn');
          await page.evaluate(() => document.activeElement.blur());
        }
        assert.ok(requests.every(url => !/(wave|equip|headphones|chef-hat|tie|phone)\.[^/]+\.webp$|\.glb$/.test(url)),
          'Animation assets downloaded before activation');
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
            await page.locator('.portrait-canvas:not([hidden])').waitFor();
            await page.waitForTimeout(650);
            await page.screenshot({ path: `out/home/${width}-wave.png` });
            await page.getByRole('status').filter({ hasText: 'wave has finished' }).waitFor();
            assert.equal(await page.locator('.portrait-canvas').getAttribute('hidden'), '');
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
          if (mode === 'interactive') {
            await page.locator('.equip-canvas:visible').waitFor();
            assert.ok(await page.locator('.equip-canvas').evaluate(canvas => canvas.width === 320 && canvas.height === 400));
            await page.screenshot({ path: `out/home/${width}-journey-transition.png` });
          }
          await page.evaluate(() => scrollTo(0, 0));
        }

        const mobileMenu = page.locator('.mobile-menu');
        const portfolioNav = page.getByRole('navigation', { name: 'Portfolio' });
        if (width === 390 && await mobileMenu.getAttribute('open') === null) await mobileMenu.locator('summary').click();
        const journeyLink = portfolioNav.getByRole('link', { name: 'Journey', exact: true });
        await journeyLink.click();
        await page.waitForURL('**/#journey');
        const map = page.getByRole('radiogroup', { name: 'Journey stations' });
        if (width === 390 && await mobileMenu.getAttribute('open') !== null) await mobileMenu.locator('summary').click();
        await page.locator('#journey').evaluate(section => section.scrollIntoView({ behavior: 'instant' }));
        await page.getByRole('heading', { name: 'NYU Tandon', exact: true }).waitFor();
        if (mode !== 'static') await page.locator('.portrait-image').waitFor({ state: 'hidden' });
        if (mode === 'interactive') {
          await page.screenshot({ path: `out/home/${width}-journey.png` });
          if (width === 390) {
            const story = page.locator('.station-card:visible .station-story');
            const band = await page.locator('.section-dock').boundingBox();
            assert.equal(band.width, width, 'The phone portrait needs its own reading margin');
            await page.mouse.wheel(0, 180);
            await page.waitForFunction(top =>
              [...document.querySelectorAll('.station-story')].some(story =>
                story.offsetHeight && story.getBoundingClientRect().bottom < top), band.y);
            assert.ok((await story.boundingBox()).y >= (await page.locator('.site-header').boundingBox()).height);
            await page.locator('#journey').evaluate(section => section.scrollIntoView({ behavior: 'instant' }));
          }
        }
        const mapY = (await map.boundingBox()).y;
        const selectedCard = page.locator('.station-card:visible');
        for (const id of ['bank', 'it', 'amazon', 'vit', 'nyu']) {
          const radio = map.locator(`input[value="${id}"]`);
          await radio.check();
          assert.equal(await selectedCard.getAttribute('id'), 'card-' + id);
          assert.equal(await selectedCard.count(), 1);
          if (width === 1440) await checkPanelEdges(selectedCard, page.locator('.journey-plan'), 'Journey ' + id);
          assert.ok(await selectedCard.locator('img').evaluate(async image => {
            await image.decode();
            return image.naturalWidth > 0;
          }));
          assert.ok((await selectedCard.locator('.station-date').textContent()).length > 0);
          assert.ok(Math.abs((await map.boundingBox()).y - mapY) < 1, 'Map shifted on station change');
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
        const dock = page.locator('.section-dock');
        if (mode !== 'static') {
          await dock.waitFor();
          assert.match(await dock.locator('img').getAttribute('src'), /hold\./);
        }
        if (mode === 'interactive' || mode === 'reduced') {
          // Stop between the earlier outfit cue and the navigation threshold.
          await page.locator('#publications').evaluate(section => {
            const header = document.querySelector('.site-header').offsetHeight;
            scrollBy(0, section.getBoundingClientRect().top - header - (innerHeight - header) * .55);
          });
          if (mode === 'interactive') await dock.locator('canvas:not(.gaze)').waitFor({ state: 'visible' });
          else assert.ok(await dock.locator('canvas:not(.gaze)').isHidden());
          assert.equal(await page.locator('.desktop-nav a[aria-current]').getAttribute('href'), '#journey');
        }
        if (width === 390) await page.locator('.mobile-menu summary').click();
        await page.getByRole('link', { name: 'Publications', exact: true }).click();
        await page.waitForURL('**/#publications');
        if (mode !== 'static') {
          const section = page.locator('#publications');
          await section.focus();
          assert.equal(await section.evaluate(el => getComputedStyle(el).outlineStyle), 'none',
            'A fragment landing should mark the heading without framing the entire section');
        }
        const cards = page.locator('.paper-record');
        assert.equal(await cards.count(), 4);
        const sources = ['10.4018/IJSI.297989', '9456183', '9579665', '9697248'];
        for (const [i, source] of sources.entries()) {
          if (mode !== 'static') {
            if (width === 390) await page.locator('.topic-select').selectOption(String(i));
            else await page.locator('.topic-list a').nth(i).press('Enter');
            assert.equal(await page.locator('.paper-record:visible').count(), 1);
          }
          const card = cards.nth(i);
          assert.ok(await card.isVisible());
          if (width === 1440 && mode !== 'static') {
            await checkPanelEdges(page.locator('.index-head'), card, 'Publication ' + (i + 1),
              page.locator('.topic-list a').last());
          }
          assert.equal(await card.locator('.paper-link').getAttribute('href'),
            i ? 'https://ieeexplore.ieee.org/document/' + source : 'https://doi.org/' + source);
          assert.equal((await card.locator('.record-top').innerText()).includes('IEEE'), i > 0);
        }
        if (mode !== 'static') {
          await page.waitForFunction(() => {
            const image = document.querySelector('.section-dock img');
            return !image.hidden && image.complete && image.currentSrc.includes('glasses-still');
          });
          const before = await dock.boundingBox();
          await page.locator('#publications').evaluate(section =>
            scrollBy(0, section.getBoundingClientRect().bottom - innerHeight));
          assert.deepEqual(await dock.boundingBox(), before);
          if (mode === 'interactive') {
            await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
            await page.locator('#publications').evaluate(el => el.scrollIntoView());
            if (width === 390) await page.locator('.topic-select').selectOption('2');
            await page.screenshot({ path: 'out/home/' + width + '-publications.png', animations: 'disabled' });
          }
          if (mode === 'reduced') assert.ok(requests.every(url => !/\/glasses\.[^/]+\.webp$/.test(url)));
        }
        if (width === 390 && await mobileMenu.getAttribute('open') === null) await mobileMenu.locator('summary').click();
        await page.getByRole('navigation', { name: 'Portfolio' }).getByRole('link', { name: 'Engineering' }).click();
        await page.waitForURL('**/#engineering');
        const engineering = page.getByRole('region', { name: 'Engineering' });
        await engineering.getByRole('heading', { name: 'How I built the wave' }).waitFor();
        const sheet = engineering.locator('img.wave-sheet');
        await sheet.evaluate(image => image.decode());
        if (mode === 'static') {
          assert.ok(await engineering.locator('.engineering-still').isVisible());
          assert.equal(await engineering.getByRole('slider').count(), 0);
          assert.equal(await engineering.getByRole('combobox').count(), 0);
          if (width === 390) await page.locator('.mobile-menu summary').click();
        } else {
          assert.ok(!(await page.locator('.mobile-menu').evaluate(menu => menu.open)));
          await page.locator('.desktop-nav a[href="#engineering"][aria-current]').waitFor({ state: 'attached' });
          await dock.locator('img[src*="headphones-still"]:visible').evaluate(image => image.decode());
          const frame = engineering.getByRole('slider');
          assert.equal(await frame.getAttribute('aria-label'), 'Wave frame');
          assert.equal(await frame.inputValue(), '24');
          await frame.press('ArrowRight');
          assert.equal(await frame.inputValue(), '25');
          await engineering.getByRole('button', { name: 'Previous frame' }).click();
          assert.equal(await frame.inputValue(), '24');
          await frame.press('End');
          assert.equal(await frame.inputValue(), '60');
          await frame.press('Home');
          await engineering.getByRole('button', { name: 'Next frame' }).click();
          assert.equal(await frame.inputValue(), '2');
          await sheet.click({ position: { x: 5, y: 5 } });
          assert.equal(await frame.inputValue(), '1');
          if (mode === 'interactive') {
            await engineering.getByRole('button', { name: 'Play wave' }).press('Enter');
            await page.waitForFunction(() => document.querySelector('#wave-frame').valueAsNumber > 3);
            await engineering.getByRole('button', { name: 'Pause wave' }).press('Space');
            await page.waitForFunction(() => document.querySelector('.wave-detail canvas').width === 384);
            await engineering.evaluate(el => el.scrollIntoView());
            await frame.fill('24');
            await page.mouse.move(0, 0);
            await page.screenshot({ path: 'out/home/' + width + '-engineering.png' });
            // Change course while the headphones are coming off.
            await page.locator('#publications').evaluate(el => el.scrollIntoView());
            await dock.locator('canvas:not(.gaze)').waitFor({ state: 'visible' });
            await engineering.evaluate(el => el.scrollIntoView());
            await dock.locator('img[src*="headphones-still"]:visible').waitFor();
          }
          if (mode === 'reduced') {
            assert.equal(await engineering.getByRole('button', { name: 'Play wave' }).count(), 0);
            assert.ok(requests.every(url => !/\/(wave|equip|headphones)\.[^/]+\.webp$|\.glb$/.test(url)));
          }
          if (mode === 'failed-wave') await engineering.getByText(/using the smaller preview/i).waitFor();
          const sprites = engineering.getByRole('combobox', { name: 'Animation' });
          assert.equal(await sprites.count(), 1, 'Engineering needs a sprite picker');
          assert.equal(await sprites.inputValue(), 'wave');
          assert.ok(requests.every(url => !/\/(chef-hat|tie|phone)\.[^/]+\.webp$/.test(url)));
          if (mode === 'failed-wave') {
            await sprites.selectOption('headphones');
            await engineering.getByRole('status').filter({ hasText: /couldn’t load headphones/i }).waitFor();
            assert.equal(await sprites.inputValue(), 'wave');
            assert.equal(await frame.getAttribute('max'), '60');
          } else {
            for (const [id, count] of Object.entries({ backpack: 26, glasses: 25, headphones: 25,
              'chef-hat': 25, tie: 25, phone: 25, wave: 60 })) {
              await sprites.selectOption(id);
              await engineering.locator(`figure[data-sprite="${id}"]`).waitFor();
              assert.equal(await frame.getAttribute('max'), String(count));
              assert.equal(await engineering.locator('.play-wave path:visible').count(), mode === 'reduced' ? 0 : 1);
              assert.ok(await engineering.getByRole('heading', {
                name: id === 'wave' ? 'How I built the wave' : 'How I switch props',
              }).isVisible());
              await frame.press('Home');
              const detail = engineering.locator('.wave-detail canvas');
              const first = await detail.evaluate(canvas => canvas.toDataURL());
              await frame.press('End');
              assert.equal(await frame.inputValue(), String(count));
              if (id !== 'wave') assert.notEqual(await detail.evaluate(canvas => canvas.toDataURL()), first);
              if (id === 'chef-hat' && mode === 'interactive') {
                await engineering.evaluate(el => el.scrollIntoView());
                await page.screenshot({ path: 'out/home/' + width + '-chef-hat.png' });
              }
            }
            assert.ok(requests.every(url => !url.endsWith('.glb')));
          }
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await checkBaking(page, width, mode);
        await checkPalette(page);
        await checkContact(page, width, mode);
        await checkPalette(page);
        await page.getByRole('link', { name: 'Pranav Iyer home' }).click();
        await page.waitForURL('**/#home');
        await portrait.waitFor();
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
