import assert from 'node:assert/strict';
import sharp from 'sharp';

// Two partially transparent portraits composited normally show the ivory page
// through the dark jeans. Sample the actual browser output during handoff.
async function checkHandoff(page) {
  const figure = page.locator('.portrait-character');
  async function denim() {
    const { x, y, width, height } = await figure.boundingBox();
    const clip = { x: x + width * .49, y: y + height * .95, width: 6, height: 6 };
    const pixels = await sharp(await page.screenshot({ clip })).stats();
    return pixels.channels[0].mean;
  }
  const before = await denim();
  await page.evaluate(() => scrollTo(0, (document.querySelector('#journey').getBoundingClientRect().top
    - document.querySelector('.site-header').offsetHeight) * .08));
  await figure.locator('.equip-canvas').waitFor({ timeout: 3000 });
  const during = await denim();
  assert.ok(Math.abs(before - during) < 18, `Travel revealed the page through the portrait (${before} to ${during})`);
  await page.evaluate(() => scrollTo(0, 0));
  await figure.locator('.equip-canvas').waitFor({ state: 'hidden' });
}

export async function checkTracking(browser, origin) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const loads = [];
  page.on('request', req => {
    if (req.url().includes('/look-') || req.url().endsWith('.glb')) loads.push(req.url());
  });
  try {
    await page.goto(origin);
    await page.locator('.wave:enabled').waitFor();
    assert.deepEqual(loads, [], 'Tracking should wait for mouse movement');
    await checkHandoff(page);
    const home = page.locator('.portrait-character .gaze');
    const corner = page.locator('.dock-character .gaze');
    async function aim(canvas, x, y) {
      await page.mouse.move(x, y);
      await canvas.waitFor({ timeout: 3000 });
      await page.waitForTimeout(500);
      return canvas.evaluate(el => {
        const sample = document.createElement('canvas');
        sample.width = 40;
        sample.height = 32;
        const ctx = sample.getContext('2d', { willReadFrequently: true });
        function crop(top) {
          ctx.clearRect(0, 0, 40, 32);
          ctx.drawImage(el, el.width * .3, el.height * top, el.width * .4, el.height * .26, 0, 0, 40, 32);
          return Array.from(ctx.getImageData(0, 0, 40, 32).data);
        }
        return { face: crop(.16), torso: crop(.72) };
      });
    }
    function checkTurn(a, b, label) {
      const difference = a.face.reduce((sum, v, i) => sum + Math.abs(v - b.face[i]), 0) / a.face.length;
      assert.ok(difference > 3, label + ' should move the face (' + difference + ')');
      assert.deepEqual(a.torso, b.torso, label + ' should keep the torso still');
    }
    const left = await aim(home, 45, 150);
    const right = await aim(home, 1420, 150);
    checkTurn(left, right, 'Horizontal movement on Home');
    const down = await aim(home, 1420, 870);
    checkTurn(right, down, 'Vertical movement on Home');
    assert.ok(await page.locator('.portrait-canvas').isHidden(), 'Distant tracking must not trigger a wave');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await home.waitFor({ state: 'detached', timeout: 2000 });
    await page.mouse.move(1060, 360);
    await page.locator('.portrait-canvas:visible').waitFor({ timeout: 2500 });
    await home.waitFor({ timeout: 1500 });
    await page.waitForFunction(() => parseInt(document.querySelector('.frame-count').textContent) >= 7);
    // Halfway between two yaw samples the old eye alignment shifted both
    // ears too, producing a wide band of translucent pixels at each edge.
    const fringe = await home.evaluate(el => {
      const w = el.width, h = el.height;
      const pixels = el.getContext('2d').getImageData(0, 0, w, h).data;
      let count = 0, rows = 0;
      for (let y = Math.floor(h * .16); y < h * .34; y++) {
        rows++;
        for (let x = Math.floor(w * .62); x < w; x++) {
          const alpha = pixels[4 * (y * w + x) + 3];
          if (alpha > 25 && alpha < 230) count++;
        }
      }
      return count / rows;
    });
    assert.ok(fringe < 2.6, `Head edge doubled between directions (${fringe.toFixed(2)} pixels)`);
    // The wave is still running. Only compare the face, clear of the hand.
    const facePixels = () => home.evaluate(el => {
      const sample = document.createElement('canvas');
      sample.width = sample.height = 96;
      sample.getContext('2d').drawImage(el, el.width / 2 - 48, el.height * .16, 96, 96, 0, 0, 96, 96);
      return sample.toDataURL();
    });
    await page.waitForFunction(() => parseInt(document.querySelector('.frame-count').textContent) >= 10);
    const held = await facePixels();
    await page.mouse.move(1061, 361);
    await page.waitForTimeout(180);
    assert.ok(held === await facePixels(), 'A one-pixel tremor restarted the settled turn');
    const zoomed = await home.boundingBox();
    await page.evaluate(() => scrollTo(0, 4));
    await page.locator('.equip-canvas').waitFor({ timeout: 1500 });
    assert.ok((await home.boundingBox()).width > zoomed.width * .97, 'First scroll dropped the zoom');
    await page.evaluate(() => scrollTo(0, 0));
    await page.locator('.equip-canvas').waitFor({ state: 'hidden' });
    await checkHandoff(page);
    for (const [id, pose] of [['journey','backpack'], ['publications','glasses'], ['engineering','headphones'],
      ['baking','chef'], ['contact','phone']]) {
      await page.locator('#' + id).evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
      await page.waitForFunction(pose => document.querySelector('.dock-character .gaze')?.dataset.pose === pose,
        pose, { timeout: 5000 });
      const far = await aim(corner, 65, 90);
      const above = await aim(corner, 1420, 90);
      checkTurn(far, above, id);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await corner.waitFor({ state: 'hidden', timeout: 1500 });
    assert.ok(await page.locator('.section-dock img').isVisible());
    assert.ok(loads.every(url => !url.endsWith('.glb')));
  } finally {
    await page.close();
  }

  const fallback = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await fallback.route('**/look-*.webp', route => route.abort());
    await fallback.goto(origin);
    await fallback.locator('.wave:enabled').waitFor();
    const failed = fallback.waitForEvent('requestfailed', req => req.url().includes('/look-home'));
    await fallback.mouse.move(1060, 360);
    await failed;
    await fallback.locator('.portrait-canvas:visible').waitFor({ timeout: 3000 });
    assert.equal(await fallback.locator('.gaze').count(), 0, 'A failed head sheet should leave the original wave visible');
  } finally {
    await fallback.close();
  }
}
