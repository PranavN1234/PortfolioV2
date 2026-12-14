import assert from 'node:assert/strict';

const email = 'pranavniyer@gmail.com';

async function checkPostcard(page) {
  const section = page.locator('#contact');
  const address = section.getByRole('link', { name: email });
  assert.equal(await address.getAttribute('href'), 'mailto:' + email);
  assert.equal(await address.innerText(), email);
  assert.equal(await address.locator('span').evaluate(el => getComputedStyle(el).userSelect), 'text');
  assert.equal(await section.getByRole('link', { name: 'GitHub' }).getAttribute('href'), 'https://github.com/PranavN1234');
  assert.equal(await section.getByRole('link', { name: 'LinkedIn' }).getAttribute('href'), 'https://www.linkedin.com/in/pranavniyer/');
  assert.equal(await section.getByRole('link', { name: 'Back to top' }).getAttribute('href'), '#home');
  assert.ok(await section.evaluate(el => {
    const portrait = document.querySelector('.section-dock:not([hidden]) img') || el.querySelector('.contact-still');
    const box = portrait.getBoundingClientRect();
    const card = el.querySelector('.postcard').getBoundingClientRect();
    const text = el.querySelector('.email-link span');
    const range = document.createRange();
    range.selectNodeContents(text);
    return document.documentElement.scrollWidth <= innerWidth
      && range.getClientRects().length === 1
      && text.getBoundingClientRect().right < card.right
      && [...el.querySelectorAll('a, button:not([hidden])')].every(link => {
        const r = link.getBoundingClientRect();
        return r.width > 0 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth
          && (r.bottom <= box.top || r.right <= box.left || r.top >= box.bottom);
      });
  }), 'Keep the email on one line and every action clear of the portrait');
}

export async function checkContact(page, width, mode) {
  const menu = page.locator('.mobile-menu');
  if (width === 390) await menu.locator('summary').press('Enter');
  const nav = page.getByRole('navigation', { name: 'Portfolio' });
  await nav.getByRole('link', { name: 'Contact' }).press('Enter');
  await page.waitForURL('**/#contact');
  if (mode === 'static') {
    if (width === 390) await menu.locator('summary').click();
    assert.ok(await page.locator('.copy-address').isHidden());
    await page.locator('.contact-still').evaluate(image => image.decode());
  } else {
    assert.ok(!(await menu.evaluate(el => el.open)));
    await page.locator('.desktop-nav a[href="#contact"][aria-current]').waitFor({ state: 'attached' });
    if (mode === 'interactive') await page.locator('.section-dock canvas:not(.gaze):visible').waitFor();
    await page.locator('.section-dock img[src*="phone-still"]:visible').evaluate(image => image.decode());
    assert.ok(await page.locator('.contact-still').isHidden());
  }
  await checkPostcard(page);
  if (mode === 'interactive') await page.screenshot({ path: 'out/home/' + width + '-contact.png' });
}

export async function checkNarrowContact(browser, origin) {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  const requests = [];
  page.on('request', request => requests.push(request.url()));
  try {
    // Exercise both clipboard paths without changing the machine's clipboard.
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.copied = text; } },
    }));
    await page.goto(origin + '/#contact');
    assert.equal(await page.getByRole('region', { name: 'Contact' }).count(), 1, 'Missing Contact postcard');
    await page.locator('.section-dock img[src*="phone-still"]:visible').waitFor();
    assert.ok(requests.every(url => !/\/phone\.[^/]+\.webp$|\.glb$/.test(url)));
    await checkPostcard(page);
    await page.screenshot({ path: 'out/home/320-contact.png' });
    await page.emulateMedia({ forcedColors: 'active' });
    const greeting = page.getByRole('heading', { name: 'Say hello.' });
    assert.ok(await greeting.evaluate(el => {
      const letters = el.querySelector('.hello path');
      return letters && getComputedStyle(letters).fill === getComputedStyle(el).color;
    }), 'The pixel greeting must follow the system text color in high contrast');
    await page.emulateMedia({ forcedColors: 'none' });
    await page.locator('#contact').focus();
    for (const label of ['Back to top', email, 'Copy email', 'GitHub', 'LinkedIn']) {
      await page.keyboard.press('Tab');
      assert.equal((await page.locator(':focus').innerText()).trim(), label);
      if (label !== 'Copy email') continue;
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => window.copied), email);
      await page.getByText('Copied!', { exact: true }).waitFor();
      await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw Error('Denied'); }; });
      await page.keyboard.press('Space');
      await page.getByText('Email selected', { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => getSelection().toString()), email);
    }
    await page.getByRole('link', { name: 'Back to top' }).press('Enter');
    await page.waitForURL('**/#home');
    await page.waitForFunction(() => scrollY === 0);
  } finally {
    await page.close();
  }
}
