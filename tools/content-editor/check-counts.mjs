import { startEditor } from './server.mjs';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import path from 'node:path';
import { tmpdir } from 'node:os';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const server = await startEditor(0);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage();
  page.on('dialog', dialog => dialog.accept());
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.getByRole('button', { name: '首页', exact: true }).click();
  const titleSize = page.locator('[data-font-size-path="home.heroSlides.0.title"]');
  await titleSize.fill('64');
  const pagePreview = page.locator('.hero-page-preview').first();
  await pagePreview.scrollIntoViewIfNeeded();
  await pagePreview.screenshot({ path: path.join(tmpdir(), 'voocoo-editor-hero-live-preview.png') });
  assert.equal(await pagePreview.locator('[data-page-preview="home.heroSlides.0.title"]').evaluate(node => getComputedStyle(node).fontSize), '64px');
  await page.locator('#cancel').click();
  await page.getByRole('button', { name: '首页', exact: true }).click();
  const bar = page.locator('[data-list-path="home.heroSlides"]');
  await bar.getByRole('spinbutton').fill('5');
  await bar.getByRole('button', { name: '应用数量' }).click();
  await page.locator('[data-path="home.heroSlides.4.title"]').waitFor();
  assert.equal(await page.locator('input[data-image-path="home.heroSlides.4.mobileImage"]').count(), 1);
  await bar.getByRole('spinbutton').fill('0');
  await bar.getByRole('button', { name: '应用数量' }).click();
  await bar.getByRole('button', { name: '新增Hero Banner', exact: true }).click();
  await page.locator('[data-path="home.heroSlides.0.title"]').waitFor();
  await page.locator('#cancel').click();
  for (const name of ['产品', '案例', '门店']) {
    await page.getByRole('button', { name, exact: true }).click();
    const toolbar = page.locator('.list-toolbar').first();
    await toolbar.getByRole('spinbutton').fill('2');
    await toolbar.getByRole('button', { name: '应用数量' }).click();
    assert.equal(await toolbar.getByRole('spinbutton').inputValue(), '2');
    await page.locator('#cancel').click();
  }
  console.log('PASS: Hero 网页图片预览和字号同步；Hero 五项、清空后重新新增、手机图片字段；产品/案例/门店数量与取消。未修改内容源。');
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
