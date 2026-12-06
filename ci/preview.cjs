const { chromium } = require('playwright-core');
const { strict: assert } = require('node:assert');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const url = pathToFileURL(resolve('assets/avatar/B02/hover.html')).href;

async function review(browser, options, action) {
  const page = await browser.newPage(options);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const request = route.request().url();
    if (request === url || request.startsWith('data:')) return route.continue();
    errors.push('External request blocked');
    return route.abort();
  });
  page.setDefaultTimeout(6000);
  await page.goto(url);
  const button = page.getByRole('button', { name: /wave/i });
  await button.waitFor();
  const img = button.locator('img');
  await img.evaluate(el => el.decode());
  const still = await img.getAttribute('src');
  assert.ok(still.startsWith('data:image/webp;base64,'));
  const moving = async () => {
    await page.waitForFunction(() => Number(document.querySelector('button').dataset.frame) >= 5);
    assert.ok((await img.getAttribute('src')) !== still, 'Wave never changed the image');
  };
  const idle = async () => {
    await page.waitForFunction(() => document.querySelector('button').dataset.frame === '0');
    assert.ok((await img.getAttribute('src')) === still, 'Pose did not reset');
  };
  await action({page, button, moving, idle});
  assert.deepEqual(errors, []);
  await page.close();
}

async function main() {
  const browser = await chromium.launch({channel: 'chrome'});
  try {
    await review(browser, {}, async ({page, button, moving, idle}) => {
      await button.hover();
      await moving();
      await page.mouse.move(1, 1);
      await idle();
      await page.keyboard.press('Tab');
      await moving();
      await page.keyboard.press('Escape');
      await idle();
      await page.keyboard.press('Enter');
      await moving();
      await idle();
    });
    await review(browser, {viewport: {width: 390, height: 780}, isMobile: true, hasTouch: true},
      async ({page, button, moving, idle}) => {
        await button.tap();
        await moving();
        await idle();
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      });
    await review(browser, {reducedMotion: 'reduce'}, async ({page, button}) => {
      await button.click();
      await page.waitForTimeout(350);
      assert.equal(await button.getAttribute('data-frame'), '0');
      assert.ok(await page.getByRole('status').innerText());
    });
    console.log('Offline preview passed hover, keyboard, touch and reduced motion');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
