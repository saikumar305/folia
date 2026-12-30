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
    await page.addInitScript(() => {
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', (e) => {
        window.__csp.push(e.violatedDirective + ': ' + e.blockedURI);
      });
    });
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
    await click('Media');
    await shot('media');
    if (width <= 760) {
      await click('Expand panel');
      assert.equal(await button('Collapse panel').getAttribute('aria-expanded'), 'true');
      await click('Collapse panel');
    }
    await click('Add media 1');
    await click('Edit');
    await shot('photo');
    await click('Shape');
    await click('Shape · Oval');
    await page.locator('.photo-tools').getByText('Layers').click();
    await click('Lock');
    assert.ok(await button('Unlock').isVisible());
    await click('Unlock');
    await page.locator('#close').click();
    await click('Text');
    await click('Heading');
    await page.getByLabel('Caption', { exact: true }).fill('A new chapter');
    await page.getByLabel('Caption', { exact: true }).blur();
    await shot('text');
    await page.locator('#close').click();
    await click('Layers');
    assert.ok(await button('A new chapter').isVisible());
    await page.locator('#close').click();
    await click('Preview');
    await shot('preview');
    await page.locator('#modal [aria-label="Next slide"]').click();
    await page.getByText('2 / 3', { exact: true }).and(page.locator('#modal span')).waitFor();
    await click('Export carousel');
    await shot('export');
    assert.equal(await page.locator('.files canvas').count(), 3);
    assert.equal(await page.locator('.files small').first().textContent(), 'JPEG');
    const result = page.waitForEvent('download');
    await click('Download slide 1');
    const download = await result;
    assert.match(download.suggestedFilename(), /-01.jpg$/);
    assert.equal(await download.failure(), null);
    await click('Close dialog');
    await click('Export');
    assert.ok(await button('Download all').isVisible());
    await click('Download all');
    await page
      .locator('#modal [role="status"]')
      .filter({ hasText: /Requested 3 of 3 slide downloads/ })
      .filter({ hasText: /allow multiple downloads/ })
      .filter({ hasText: /individual slide buttons/ })
      .waitFor({ timeout: 10000 });
    await page.keyboard.press('Escape');
    await page.locator('#modal').waitFor({ state: 'hidden' });
    for (const [preset, style] of [
      ['Hollow text', 'Hollow'],
      ['Neon glow', 'Glow'],
    ]) {
      await click('Text');
      await click(preset);
      assert.equal(await button(style).getAttribute('aria-pressed'), 'true');
      if (style === 'Hollow') assert.equal(await page.getByLabel('Effect color').count(), 0);
      else assert.equal(await page.getByLabel('Effect color').count(), 1);
      await shot(style);
      await page.locator('#close').click();
    }
    await click('Text');
    await click('Wavy text');
    assert.equal(await button('Outline').getAttribute('aria-pressed'), 'true');
    const spacing = page.getByRole('slider', { name: 'Letter spacing' });
    assert.equal(await spacing.inputValue(), '14');
    const pixels = () => page.locator('#canvas').evaluate((c) => c.toDataURL());
    const before = await pixels();
    await spacing.press('End');
    assert.equal(await spacing.inputValue(), '60');
    assert.ok(before !== (await pixels()));
    await click('Undo');
    assert.equal(await spacing.inputValue(), '14');
    await page.locator('#close').click();
    await click('Layers');
    const handles = page.locator('.layer-grip');
    const first = handles.first();
    const name = await first.getAttribute('aria-label');
    await shot('layers');
    const start = await first.boundingBox();
    const end = await handles.nth(1).boundingBox();
    await page.mouse.move(start.x + 15, start.y + 15);
    await page.mouse.down();
    await page.mouse.move(end.x + 15, end.y + 30, { steps: 6 });
    await page.mouse.up();
    assert.equal(await handles.nth(1).getAttribute('aria-label'), name);
    await click('Undo');
    assert.equal(await first.getAttribute('aria-label'), name);
    if (width === 390) {
      const client = await page.context().newCDPSession(page);
      const touch = (type, point) =>
        client.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: point ? [{ x: point.x + 15, y: point.y + 32 }] : [],
        });
      await touch('touchStart', start);
      await touch('touchMove', end);
      await touch('touchCancel');
      assert.equal(await first.getAttribute('aria-label'), name);
      assert.equal(await page.locator('.dragging').count(), 0);
      await touch('touchStart', start);
      await touch('touchMove', end);
      await touch('touchEnd');
      assert.equal(await handles.nth(1).getAttribute('aria-label'), name);
      await click('Undo');
      await client.detach();
    }
    await first.press('ArrowDown');
    assert.equal(await handles.nth(1).getAttribute('aria-label'), name);
    // Holding a dragged layer at the bottom edge must not expand #panel scrollHeight.
    const panelMetrics = () =>
      page.locator('#panel').evaluate((el) => ({
        scrollHeight: el.scrollHeight,
        scrollTop: el.scrollTop,
        clientHeight: el.clientHeight,
      }));
    const beforePanel = await panelMetrics();
    const panelBox = await page.locator('#panel').boundingBox();
    const dragStart = await first.boundingBox();
    await page.mouse.move(dragStart.x + 15, dragStart.y + 15);
    await page.mouse.down();
    await page.mouse.move(dragStart.x + 15, panelBox.y + panelBox.height - 4, { steps: 6 });
    await page.waitForTimeout(350);
    const heldPanel = await panelMetrics();
    await page.mouse.up();
    assert.ok(
      heldPanel.scrollHeight <= beforePanel.scrollHeight + 1,
      'layer panel expanded during drag: ' +
        beforePanel.scrollHeight +
        ' -> ' +
        heldPanel.scrollHeight,
    );
    assert.ok(
      heldPanel.scrollTop <= Math.max(0, beforePanel.scrollHeight - beforePanel.clientHeight) + 1,
      'layer panel scrolled past original max',
    );
    await page.locator('.layer-row').first().getByLabel('Lock layer').click();
    assert.ok(await first.isDisabled());
    // Verify empty scene + button and Slide grids with empty slot + buttons
    await page.locator('#close').click();
    await click('Add slide');
    await page.locator('#count').getByText('4 slides').waitFor();
    const emptySceneBtn = page.getByRole('button', {
      name: 'Add photo or video to slide 4',
      exact: true,
    });
    await emptySceneBtn.waitFor();
    await click('Layouts');
    await page.locator('#panel .slide-picker').getByRole('button', { name: 'Slide 4' }).click();
    await shot('grids-panel');
    await page.getByRole('button', { name: '2×2 grid for slide 4', exact: true }).click();
    assert.equal(await page.locator('#empty-slots .slot-placeholder:not(.is-scene)').count(), 4);
    await shot('empty-grid');
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6z8AAAAASUVORK5CYII=',
      'base64',
    );
    const chooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Add photo or video to slot 1', exact: true }).click();
    const chooser = await chooserPromise;
    assert.equal(chooser.isMultiple(), false);
    await chooser.setFiles({ name: 'slot.png', mimeType: 'image/png', buffer: tinyPng });
    await page.waitForFunction(
      () => document.querySelectorAll('#empty-slots .slot-placeholder:not(.is-scene)').length === 3,
    );
    await click('Undo');
    assert.equal(await page.locator('#empty-slots .slot-placeholder:not(.is-scene)').count(), 4);
    // Verify 4 independent edge resize handles keep the opposite side anchored
    const slotBox = await page
      .locator('#empty-slots .slot-placeholder:not(.is-scene)')
      .first()
      .boundingBox();
    await page.mouse.click(slotBox.x + 8, slotBox.y + 8);
    for (const edge of ['top', 'right', 'bottom', 'left']) {
      assert.ok(await page.locator(`#selection [data-resize="${edge}"]`).isVisible());
    }
    const selBefore = await page.locator('#selection').boundingBox();
    const leftHandle = await page.locator('#selection [data-resize="left"]').boundingBox();
    await page.mouse.move(
      leftHandle.x + leftHandle.width / 2,
      leftHandle.y + leftHandle.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      leftHandle.x + leftHandle.width / 2 - 20,
      leftHandle.y + leftHandle.height / 2,
      { steps: 4 },
    );
    await page.mouse.up();
    const selAfterLeft = await page.locator('#selection').boundingBox();
    assert.ok(selAfterLeft.width > selBefore.width + 10);
    assert.ok(
      Math.abs(selAfterLeft.x + selAfterLeft.width - (selBefore.x + selBefore.width)) < 2,
      'right edge moved when dragging left edge',
    );
    await shot('four-handles');
    // Verify selecting an empty slot and opening Media retains the slot and fills it
    await click('Media');
    await page.getByText('Tap a file to fill the selected empty slot.').waitFor();
    await click('Add media 1');
    await page.waitForFunction(
      () => document.querySelectorAll('#empty-slots .slot-placeholder:not(.is-scene)').length === 3,
    );
    await click('Undo');
    assert.equal(await page.locator('#empty-slots .slot-placeholder:not(.is-scene)').count(), 4);
    // Verify locking an empty slot disables its + button
    const nextSlot = await page
      .locator('#empty-slots .slot-placeholder:not(.is-scene)')
      .first()
      .boundingBox();
    await page.mouse.click(nextSlot.x + 8, nextSlot.y + 8);
    await click('Edit');
    await page.locator('.photo-tools').getByText('Layers').click();
    await click('Lock');
    assert.equal(
      await page.locator('#empty-slots .slot-placeholder.is-locked .slot-add').first().isDisabled(),
      true,
    );
    await click('Unlock');
    // Verify upgraded Stickers picker: search, 1-tap category chips, and 3D sticker insertion
    await page.locator('#close').click();
    await click('Stickers');
    await page.getByRole('button', { name: '3D Heart', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Polaroid', exact: true }).waitFor();
    const searchBox = page.getByLabel('Search stickers', { exact: true });
    await searchBox.fill('polaroid');
    assert.equal(
      await page.getByRole('button', { name: 'Polaroid', exact: true }).isVisible(),
      true,
    );
    assert.equal(
      await page.getByRole('button', { name: '3D Heart', exact: true }).isVisible(),
      false,
    );
    await searchBox.fill('');
    await page.locator('.sticker-chips').getByRole('button', { name: '3D', exact: true }).click();
    assert.equal(
      await page.getByRole('button', { name: '3D Heart', exact: true }).isVisible(),
      true,
    );
    assert.equal(
      await page.getByRole('button', { name: 'Polaroid', exact: true }).isVisible(),
      false,
    );
    await page.getByRole('button', { name: '3D Heart', exact: true }).click();
    await page.getByRole('heading', { name: 'Edit sticker' }).waitFor();
    // Compare rotated 3D sticker shadow pixels at 100% vs 99% opacity (must stay consistent)
    const angleSlider = page.getByRole('slider', { name: 'Angle', exact: true });
    await angleSlider.fill('90');
    await angleSlider.dispatchEvent('input');
    await angleSlider.dispatchEvent('change');
    const sampleRegion = () =>
      page.locator('#canvas').evaluate((c) => {
        const ctx = c.getContext('2d');
        return Array.from(ctx.getImageData(0, 0, c.width, c.height).data);
      });
    const opaque = await sampleRegion();
    const opacitySlider = page.getByRole('slider', { name: 'Opacity %', exact: true });
    await opacitySlider.fill('99');
    await opacitySlider.dispatchEvent('input');
    await opacitySlider.dispatchEvent('change');
    const translucent = await sampleRegion();
    let sumDiff = 0;
    let changed = 0;
    for (let i = 0; i < opaque.length; i += 4) {
      const diff = Math.max(
        Math.abs(opaque[i] - translucent[i]),
        Math.abs(opaque[i + 1] - translucent[i + 1]),
        Math.abs(opaque[i + 2] - translucent[i + 2]),
      );
      if (diff > 0) {
        sumDiff += diff;
        changed++;
      }
    }
    const meanChanged = sumDiff / Math.max(1, changed);
    assert.ok(
      meanChanged <= 4,
      `rotated 3D Heart shadow shifted between 100% and 99% opacity (meanChanged=${meanChanged.toFixed(2)})`,
    );
    // Also verify on a clean white slide that a 90°-rotated 3D Heart's shadow points down
    // at both 100% and 99% opacity (never rotated sideways inside the composite buffer).
    await page.keyboard.press('Escape');
    await click('Media');
    await click('Start blank');
    if (width > 760) await page.locator('#close').click();
    await click('Stickers');
    await page.getByRole('button', { name: '3D Heart', exact: true }).click();
    const a2 = page.getByRole('slider', { name: 'Angle', exact: true });
    await a2.fill('90');
    await a2.dispatchEvent('input');
    await a2.dispatchEvent('change');
    const measureShadow = () =>
      page.locator('#canvas').evaluate((c) => {
        const ctx = c.getContext('2d');
        const { width: w, height: h } = c;
        const data = ctx.getImageData(0, 0, w, h).data;
        let hx = 0,
          hy = 0,
          hn = 0,
          sx = 0,
          sy = 0,
          sn = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4;
            const r = data[i],
              g = data[i + 1],
              b = data[i + 2];
            if (r - g > 30 && r > 140) {
              hx += x;
              hy += y;
              hn++;
            } else if (r < 252 && g < 252 && b < 252 && Math.abs(r - b) < 25) {
              const weight = 255 - g;
              sx += x * weight;
              sy += y * weight;
              sn += weight;
            }
          }
        }
        return {
          dx: sn ? sx / sn - hx / Math.max(1, hn) : 0,
          dy: sn ? sy / sn - hy / Math.max(1, hn) : 0,
          sn,
        };
      });
    const s100 = await measureShadow();
    const o2 = page.getByRole('slider', { name: 'Opacity %', exact: true });
    await o2.fill('99');
    await o2.dispatchEvent('input');
    await o2.dispatchEvent('change');
    const s99 = await measureShadow();
    assert.ok(s100.sn > 0 && s99.sn > 0, 'expected visible shadow pixels');
    assert.ok(
      Math.abs(s100.dx - s99.dx) < 1.5 && Math.abs(s100.dy - s99.dy) < 1.5,
      `shadow offset drifted between 100% (${s100.dx.toFixed(2)}, ${s100.dy.toFixed(2)}) and 99% (${s99.dx.toFixed(2)}, ${s99.dy.toFixed(2)})`,
    );
    assert.ok(
      s99.dy > 0 && Math.abs(s99.dx) < Math.max(2, s99.dy * 0.6),
      `99% rotated shadow did not point down (${s99.dx.toFixed(2)}, ${s99.dy.toFixed(2)})`,
    );
    assert.deepEqual(await page.evaluate(() => window.__csp), []);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Passed', width, height);
  }
} finally {
  await browser.close();
  await server.close();
}
