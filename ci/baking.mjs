import assert from 'node:assert/strict';

export async function checkBaking(page, width, mode) {
  const menu = page.locator('.mobile-menu');
  if (width === 390) await menu.locator('summary').click();
  const nav = page.getByRole('navigation', { name: 'Portfolio' });
  await nav.getByRole('link', { name: 'Baking' }).click();
  await page.waitForURL('**/#baking');
  const section = page.locator('#baking');
  const book = section.locator('.book');
  const controls = book.locator(':scope > .writing .book-controls');
  const heading = book.locator(':scope > .writing h3');
  const cover = book.locator(':scope > .picture img');
  const turn = book.locator('.turn-layer');
  const settled = () => turn.waitFor({ state: 'detached' });
  assert.equal(await heading.textContent(), 'Matcha cheesecake bars');
  await cover.evaluate(image => image.decode());
  assert.equal(await section.locator('.handle').getAttribute('href'), 'https://www.instagram.com/bakedasfrn/');
  assert.equal(await book.locator('.post').getAttribute('href'), 'https://www.instagram.com/bakedasfrn/p/DFXxnN0uSNZ/');
  if (mode === 'static') {
    assert.ok(await controls.isHidden());
    assert.ok(await section.locator('.baking-still').isVisible());
    if (width === 390) await menu.locator('summary').click();
    return;
  }
  assert.ok(!(await menu.evaluate(el => el.open)));
  await page.locator('.desktop-nav a[href="#baking"][aria-current]').waitFor({ state: 'attached' });
  await page.locator('.section-dock img[src*="chef-hat-still"]:visible').evaluate(image => image.decode());
  if (mode === 'interactive') await page.screenshot({ path: 'out/home/' + width + '-baking.png' });

  const next = controls.getByRole('button', { name: 'Next bake' });
  const prev = controls.getByRole('button', { name: 'Previous bake' });
  await next.click();
  if (mode === 'reduced') assert.equal(await turn.count(), 0);
  else {
    await turn.waitFor({ state: 'attached' });
    assert.ok(await turn.evaluate(el => el.inert && el.getAttribute('aria-hidden') === 'true'));
  }
  await settled();
  assert.equal(await heading.textContent(), 'Strawberry panna cotta');
  if (mode === 'failed-wave') {
    await page.waitForFunction(() => {
      const photo = document.querySelector('#baking .dish');
      return photo.complete && !photo.naturalWidth && photo.alt.includes('panna cotta');
    });
  } else await cover.evaluate(image => image.decode());
  if (mode === 'interactive') await page.screenshot({ path: 'out/home/' + width + '-panna-cotta.png' });
  await next.press('ArrowRight');
  await settled();
  assert.equal(await heading.textContent(), 'Paan tres leches');
  await prev.click();
  await next.click();
  await settled();
  assert.equal(await heading.textContent(), 'Paan tres leches');

  const all = controls.getByRole('button', { name: 'All bakes' });
  await all.click();
  const grid = section.locator('.collection .photos button');
  assert.equal(await grid.count(), 8);
  assert.equal(await grid.nth(2).getAttribute('aria-current'), 'true');
  await grid.first().click();
  await settled();
  assert.ok(await all.evaluate(el => el === document.activeElement));
  await book.locator('.print').click();
  const viewer = section.locator('.viewer');
  await viewer.waitFor();
  await page.keyboard.press('ArrowRight');
  assert.equal(await viewer.locator('.paging span').textContent(), '2 / 2');
  await viewer.locator('img').evaluate(image => image.decode());
  await page.keyboard.press('Escape');
  await viewer.waitFor({ state: 'hidden' });
  assert.ok(await book.locator('.print').evaluate(el => el === document.activeElement));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

export async function checkNarrowJournal(browser, origin) {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  const requests = [];
  const errors = [];
  page.on('request', request => requests.push(request.url()));
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(origin + '/#baking');
    await page.locator('.section-dock img[src*="chef-hat-still"]:visible').waitFor();
    assert.ok(requests.every(url => !/\/(chef-hat|headphones|glasses|wave|equip)\.[^/]+\.webp$|\.glb$/.test(url)));
    assert.ok(requests.every(url => !url.includes('instagram.com')));

    // Let Playwright check stability after scrolling, before sending the touch.
    async function tapButton(button) {
      await button.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await button.tap();
    }
    const all = page.getByRole('button', { name: 'All bakes' });
    await tapButton(all);
    const collection = page.getByRole('dialog', { name: 'All bakes' });
    await collection.waitFor();
    const cookies = 'Raspberry & white chocolate cookies';
    await tapButton(collection.getByRole('button', { name: cookies }));
    await collection.waitFor({ state: 'hidden' });
    await page.getByRole('heading', { name: cookies }).waitFor();
    await page.locator('#baking .dish').evaluate(image => image.decode());
    await page.locator('#baking').evaluate(section => {
      scrollBy({ top: section.getBoundingClientRect().bottom - innerHeight, behavior: 'instant' });
    });
    assert.ok(await page.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const controls = rect('.book-controls');
      const portrait = rect('.section-dock img');
      return document.documentElement.scrollWidth <= innerWidth
        && rect('.book-controls button:last-child').right <= rect('.book').right
        && controls.bottom <= portrait.top && portrait.bottom <= rect('#baking').bottom
        && rect('.sprig').bottom < rect('.entry h3').top;
    }), 'Keep the chef between the journal controls and Contact, and clear the title of flowers');
    await page.screenshot({ path: 'out/home/320-baking.png' });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await tapButton(page.getByRole('button', { name: 'Next bake' }));
    await page.locator('.turn-layer').waitFor();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('.turn-layer').waitFor({ state: 'detached' });
    assert.equal(await page.locator('#baking .entry h3').textContent(), 'Banana bread');

    // Finish with the swipe so Chrome can handle its release separately from the taps.
    const print = page.locator('#baking .print');
    await print.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await print.boundingBox();
    const touch = await page.context().newCDPSession(page);
    for (let i = 0; i < 6; i++) {
      await touch.send('Input.dispatchTouchEvent', {
        type: i ? 'touchMove' : 'touchStart',
        touchPoints: [{ x: x + width * (.8 - .1 * i), y: y + height / 2 }],
      });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const hazelnut = 'Chocolate hazelnut cookies';
    await page.getByRole('heading', { name: hazelnut }).waitFor();
    assert.ok(await page.locator('#baking .viewer').isHidden());

    // A swipe must suppress the print's click without disabling the index.
    await all.click();
    await collection.waitFor();
    assert.equal(await collection.getByRole('button', { name: hazelnut }).getAttribute('aria-current'), 'true');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
