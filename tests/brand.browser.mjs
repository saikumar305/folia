import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
);
try {
  for (const width of [320, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 700 } });
    page.setDefaultTimeout(5000);
    const click = (name) => page.getByRole('button', { name, exact: true }).click();
    await page.goto(server.resolvedUrls.local[0]);
    await click('Text');
    await click('Brand kits');
    await page.locator('#kit-name').fill('Studio Sundays');
    await page.locator('#heading-font').selectOption('Caveat');
    await page.locator('#ink').fill('#abcdef');
    await click('Save kit');
    assert.equal(
      await page.locator('#modal').evaluate((m) => m.scrollWidth <= m.clientWidth),
      true,
    );
    await page.reload();
    await click('Background');
    await click('Brand kits');
    assert.equal(await page.locator('#ink').inputValue(), '#abcdef');
    assert.equal(await page.locator('#heading-font').inputValue(), 'Caveat');
    await page.locator('#kit-name').fill('Renamed');
    await click('Update kit');
    await page.locator('.kit-check input').check();
    await click('Apply to carousel');
    await click('Undo');
    await click('Text');
    await click('Brand kits');
    assert.equal(await page.locator('#kit-name').inputValue(), 'Renamed');
    const exported = page.waitForEvent('download');
    await click('Export kit');
    const path = await (await exported).path();
    page.on('dialog', (d) => d.accept());
    await click('Delete kit');
    assert.equal(await page.locator('#kits option').count(), 1);
    await page.locator('.kit-panel input[type=file]').setInputFiles(path);
    await page.getByText('Preview loaded. Save kit to keep it here.').waitFor();
    await click('Save kit');
    assert.equal(await page.locator('#kit-name').inputValue(), 'Renamed');
    assert.equal(await page.locator('#kits option').count(), 2);
    await page.close();
    console.log('Passed brand kits', width);
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
