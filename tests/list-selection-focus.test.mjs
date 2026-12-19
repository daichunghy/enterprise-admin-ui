import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const template = new URL('../skills/enterprise-admin-ui/assets/templates/list.html', import.meta.url).href;
let browser;

before(async () => {
  try {
    browser = await chromium.launch();
  } catch {
    browser = await chromium.launch({ channel: 'chrome' });
  }
});
after(async () => { if (browser) await browser.close(); });

async function localPage(width, exercise) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  try {
    await page.route('**/*', (route) => route.request().url().startsWith('file:')
      ? route.continue()
      : route.abort('internetdisconnected'));
    await page.goto(template);
    await exercise(page);
  } finally {
    await page.close();
  }
}

async function tabTo(page, selector) {
  for (let i = 0; i < 160; i++) {
    if (await page.locator(`${selector}:focus`).count()) return;
    await page.keyboard.press('Tab');
  }
  assert.fail(`Could not reach ${selector} with Tab`);
}

for (const width of [1440, 390]) {
  test(`list at ${width}px: Space keeps focus through select and deselect`, async () => {
    await localPage(width, async (page) => {
      const id = await page.locator('[data-select]').first().getAttribute('data-select');
      const selector = `[data-select="${id}"]`;
      const checkbox = page.locator(selector);
      await tabTo(page, selector);
      await page.keyboard.press('Space');
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-select')), id);
      assert.ok(await checkbox.isChecked());
      assert.ok(await page.locator('#bulk').isVisible());
      assert.equal(await page.locator('#bulk-count').textContent(), '1');

      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('href')), `#${id}`);
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Space');
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-select')), id);
      assert.ok(!await checkbox.isChecked());
      assert.ok(await page.locator('#bulk').isHidden());
    });
  });
}

test('list: background change does not move focus to an order checkbox', async () => {
  await localPage(1440, async (page) => {
    await tabTo(page, '#q');
    const checkbox = page.locator('[data-select]').first();
    await checkbox.evaluate((el) => {
      el.checked = true;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    assert.equal(await page.locator('#q:focus').count(), 1);
    assert.ok(await checkbox.isChecked());
    assert.equal(await page.locator('#bulk-count').textContent(), '1');
  });
});
