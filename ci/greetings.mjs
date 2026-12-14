import assert from 'node:assert/strict';

export async function checkGreetings(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const requests = [];
  page.on('request', request => {
    if (/\/greet-[\w-]+\.[\w-]+\.webp$/.test(request.url())) requests.push(request.url());
  });
  try {
    await page.goto(origin);
    await page.locator('.wave:enabled').waitFor();
    const home = page.locator('.portrait-character');
    const box = await home.boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x - 80, y);
    const wave = home.locator('.portrait-canvas');
    await wave.waitFor({ timeout: 2500 });
    await page.waitForFunction(width =>
      document.querySelector('.portrait-canvas').getBoundingClientRect().width > width * 1.03,
    box.width, { timeout: 1500 });
    assert.deepEqual(await home.boundingBox(), box, 'Zoom must not enlarge the hover area');
    await page.mouse.move(box.x + 10, y);
    await page.waitForFunction(width =>
      Math.abs(document.querySelector('.portrait-canvas').getBoundingClientRect().width / width - 1.08) < .001,
    box.width, { timeout: 1500 });
    assert.equal(requests.length, 0, 'Home should not load accessory greetings');

    const dock = page.locator('.section-dock');
    const jump = id => page.locator('#' + id).evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    const hold = name => dock.locator(`img[src*="${name}"]:visible`).waitFor({ timeout: 3500 });
    // A wheel or trackpad can stop with the Journey board in view but
    // short of the exact link destination. Leave the mouse where it lands.
    const frame = dock.locator('.dock-character');
    const corner = await frame.boundingBox();
    await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
    await page.locator('#journey').evaluate(section => {
      const distance = section.getBoundingClientRect().top - document.querySelector('.site-header').offsetHeight;
      scrollTo({ top: distance * .88, behavior: 'instant' });
    });
    await hold('hold.');
    const backpack = frame.locator('.gaze[data-pose="backpack"]');
    await backpack.waitFor({ timeout: 2000 });
    await page.waitForTimeout(550);
    const scale = (await backpack.boundingBox()).width / corner.width;
    assert.ok(Math.abs(scale - 1.04) < .001, 'Journey should zoom under a waiting mouse, got ' + scale);
    await page.mouse.move(0, 0);
    await page.waitForFunction(width =>
      Math.abs(document.querySelector('.dock-character .gaze').getBoundingClientRect().width - width) < .2,
    corner.width, { timeout: 1500 });
    for (const [id, name] of [
      ['journey', 'hold.'], ['publications', 'glasses-still'],
      ['engineering', 'headphones-still'], ['baking', 'chef-hat-still'],
      ['contact', 'phone-still'],
    ]) {
      await page.mouse.move(0, 0);
      await jump(id);
      await hold(name);
      const anchor = await dock.locator('img').boundingBox();
      await page.mouse.move(anchor.x - 40, anchor.y + anchor.height / 2);
      await page.waitForTimeout(500);
      assert.ok(await dock.locator('canvas:not(.gaze)').isHidden(), 'Small portrait waved on ' + id);
      const zoom = (await dock.locator('.gaze').boundingBox()).width / anchor.width;
      assert.ok(zoom > 1.025 && zoom <= 1.055, id + ' should only enlarge slightly');
      assert.equal(requests.length, 0, 'No corner greeting should download');
      await page.mouse.move(0, 0);
      await page.waitForFunction(width =>
        Math.abs(document.querySelector('.section-dock img').getBoundingClientRect().width - width) < .2,
      anchor.width, { timeout: 1500 });
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await hold('phone-still');
    await page.mouse.move(1320, 812);
    await page.waitForTimeout(250);
    assert.equal(await dock.locator('.gaze').count(), 0);
    assert.deepEqual(await dock.locator('img').boundingBox(), await dock.locator('.dock-character').boundingBox());
  } finally {
    await page.close();
  }
}

export async function checkTouchGreetings(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    await page.goto(origin);
    await page.locator('.wave:enabled').waitFor();
    await page.locator('.portrait-image').tap();
    await page.locator('.portrait-canvas').waitFor({ timeout: 2500 });
    const dock = page.locator('.section-dock');
    await page.locator('#journey').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
    await dock.locator('img[src*="hold."]:visible').waitFor({ timeout: 3500 });
    const frame = await dock.locator('img').boundingBox();
    await page.touchscreen.tap(frame.x + frame.width / 2, frame.y + frame.height / 2);
    await page.waitForTimeout(400);
    assert.ok(await dock.locator('canvas:not(.gaze)').isHidden());
    assert.equal(await dock.locator('.gaze').count(), 0);
  } finally {
    await page.close();
  }
}
