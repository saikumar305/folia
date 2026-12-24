import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
);
try {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1366, 850],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 1000 });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(server.resolvedUrls.local[0]);
    const button = (name) => page.getByRole('button', { name, exact: true });
    const click = (name) => button(name).click();
    const shot = async (name) => {
      if (process.env.CAPTURE) await page.screenshot({ path: '/tmp/' + name + width + '.png' });
    };
    await button('Stickers').waitFor();
    await page.waitForFunction(() => document.querySelector('#canvas').width > 300);
    await shot('home');
    for (const selector of ['header', '.bar', 'nav', 'footer']) {
      assert.ok(
        await page.locator(selector).evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        selector + ' overflows at ' + width,
      );
    }
    if (width > 760) await click('Close panel');
    await click('Slide timeline');
    await click('Go to slide 1');
    await click('Slide timeline');
    await click('Next slide');
    assert.equal(await page.locator('#position').textContent(), '2 / 3');
    await click('Slide timeline');
    assert.equal(
      await page.locator('#slide-strip [aria-current]').getAttribute('aria-label'),
      'Go to slide 2',
    );
    await click('Go to slide 3');
    await click('Slide timeline');
    assert.equal(await button('Next slide').isDisabled(), true);
    await click('Previous slide');
    await click('Add slide');
    await page.locator('#count').getByText('4 slides').waitFor();
    await click('Undo');
    assert.equal(await page.locator('#count').textContent(), '3 slides');
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Passed', width, height);
  }
} finally {
  await browser.close();
  await server.close();
}
