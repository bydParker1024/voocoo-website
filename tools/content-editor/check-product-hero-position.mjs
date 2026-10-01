// Run with PLAYWRIGHT_PATH pointing to an existing Playwright installation; the site must run on port 3000.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { startEditor } from './server.mjs';
import { read, validate, serialize } from './adapter.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = resolve(import.meta.dirname, '../..');
const output = resolve(root, 'outputs/product-hero-position');
const paths = ['content/site-data.ts', 'content/case-summaries.ts'].map((name) => resolve(root, name));
const originals = await Promise.all(paths.map((path) => readFile(path)));
let owned = originals;
let saved = false;
let browser, server, failure;
const report = { checks: 0, restored: false };
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1.1, `${actual} != ${expected}`);
const unchanged = async () => assert.ok((await Promise.all(paths.map((path) => readFile(path)))).every((bytes, i) => bytes.equals(owned[i])), 'External content change; refusing to overwrite');
const withoutProductHero = (data) => { const copy = structuredClone(data); delete copy.site.pageHeroes.products; return copy; };
await mkdir(output, { recursive: true });

try {
  const original = await read();
  for (const key of ['desktopHeroTextPositionY', 'mobileHeroTextPositionY']) {
    for (const value of [-1, 101, NaN]) {
      const invalid = structuredClone(original.data);
      invalid.site.pageHeroes.products[key] = value;
      await assert.rejects(validate(invalid, original.data), /垂直位置/);
    }
  }
  server = await startEditor(0);
  const editorURL = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const editor = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const site = await browser.newPage();
  editor.on('dialog', (dialog) => dialog.accept());
  await editor.addInitScript(() => localStorage.setItem('voocoo-editor-section', 'products.hero'));
  await editor.goto(editorURL, { waitUntil: 'networkidle' });
  const control = (title) => editor.locator('.hero-layout-control').filter({ has: editor.locator('strong', { hasText: new RegExp(`^${title}$`) }) }).locator('input[type="range"]');
  const position = () => control('标题组垂直位置');
  const height = () => control('Hero 高度');
  const mode = (mobile) => editor.getByRole('button', { name: mobile ? '手机预览' : '桌面预览', exact: true }).click();
  const move = async (input, value) => input.evaluate((node, amount) => { node.value = String(amount); node.dispatchEvent(new Event('input', { bubbles: true })); }, value);
  const measure = (target, preview = false) => target.locator(preview ? '.hero-layout-preview-frame' : '.inner-hero-products').evaluate((hero, preview) => {
    const title = hero.querySelector(preview ? '.hero-layout-preview-title' : '.inner-hero-title-layout');
    const description = hero.querySelector(preview ? '.hero-layout-preview-description' : '.inner-hero-description-layout');
    const text = title.querySelector(preview ? 'h2' : 'h1');
    const rect = hero.getBoundingClientRect(), t = title.getBoundingClientRect(), d = description.getBoundingClientRect();
    const css = getComputedStyle(hero);
    return { height: rect.height, minHeight: parseFloat(css.minHeight), width: rect.width,
      top: t.top - rect.top, bottom: d.bottom - rect.top, groupHeight: d.bottom - t.top,
      gap: d.top - t.bottom, paddingTop: parseFloat(css.paddingTop), paddingBottom: parseFloat(css.paddingBottom),
      position: Number(css.getPropertyValue('--hero-text-position-y')),
      titleFont: getComputedStyle(text).font, titleColor: getComputedStyle(text).color,
      overflow: hero.scrollHeight > hero.clientHeight + 1 || hero.scrollWidth > hero.clientWidth + 1 || document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      nextOverlaps: !preview && hero.nextElementSibling.getBoundingClientRect().top < rect.bottom - 1 };
  }, preview);
  function safe(metrics, expected) {
    assert.equal(metrics.overflow, false);
    assert.equal(metrics.nextOverlaps, false);
    assert.ok(metrics.top >= metrics.paddingTop - 1);
    assert.ok(metrics.bottom <= metrics.height - metrics.paddingBottom + 1);
    const free = Math.max(0, metrics.height - metrics.paddingTop - metrics.paddingBottom - metrics.groupHeight);
    near(metrics.top, metrics.paddingTop + free * expected / 100);
    report.checks++;
  }
  for (const mobile of [false, true, false]) {
    await mode(mobile);
    assert.equal(await editor.locator('#save').isDisabled(), true, 'Preview switches must stay clean');
    assert.equal(await position().inputValue(), String(original.data.site.pageHeroes.products[mobile ? 'mobileHeroTextPositionY' : 'desktopHeroTextPositionY']));
    assert.equal(await position().getAttribute('min'), '0');
    assert.equal(await position().getAttribute('max'), '100');
  }
  const copy = await editor.locator('.hero-layout-editor .fields').evaluate((node) => [...node.querySelectorAll('input,textarea')].map((input) => input.value));
  for (const mobile of [false, true]) {
    await mode(mobile);
    for (const size of mobile ? [360, 500] : [420, 500, 720]) {
      await move(height(), size);
      let group;
      for (const value of [0, 50, 100]) {
        await move(position(), value);
        const metrics = await measure(editor, true);
        safe(metrics, value);
        assert.equal(metrics.minHeight, size);
        if (group) { near(metrics.groupHeight, group.groupHeight); near(metrics.gap, group.gap); assert.equal(metrics.titleFont, group.titleFont); }
        group = metrics;
        assert.equal(await height().inputValue(), String(size));
        const initialHero = original.data.site.pageHeroes.products;
        if (size !== initialHero[mobile ? 'mobileHeroMinHeight' : 'desktopHeroMinHeight'] || value !== initialHero[mobile ? 'mobileHeroTextPositionY' : 'desktopHeroTextPositionY']) assert.match(await editor.locator('#state').innerText(), /未保存/);
      }
    }
    await move(height(), mobile ? 360 : 500);
    await move(position(), mobile ? 75 : 25);
  }
  await mode(false);
  assert.equal(await height().inputValue(), '500');
  assert.equal(await position().inputValue(), '25', 'Mobile settings must preserve desktop settings');
  await editor.route('**/api/save', async (route) => {
    await unchanged();
    assert.deepEqual(withoutProductHero(route.request().postDataJSON().data), withoutProductHero(original.data));
    await route.continue();
  });
  const responsePromise = editor.waitForResponse((response) => new URL(response.url()).pathname === '/api/save');
  await editor.locator('#save').click();
  const response = await responsePromise;
  const result = await response.json();
  assert.ok(response.ok(), result.error);
  owned = [Buffer.from(serialize(result.data, original.declarations)), originals[1]];
  saved = true;
  await unchanged();
  assert.deepEqual(withoutProductHero(result.data), withoutProductHero(original.data));
  await editor.locator('#message').filter({ hasText: '保存成功' }).waitFor();
  assert.match(await editor.locator('#state').innerText(), /已保存/);
  await editor.reload({ waitUntil: 'networkidle' });
  for (const mobile of [false, true]) {
    await mode(mobile);
    assert.equal(await position().inputValue(), mobile ? '75' : '25');
    assert.equal(await height().inputValue(), mobile ? '360' : '500');
  }
  const frontend = process.env.SITE_URL || 'http://127.0.0.1:3000';
  report.widths = [375, 390, 430, 768, 800, 1024, 1366, 1440, 1920];
  for (const width of report.widths) {
    const mobile = width <= 800;
    await site.setViewportSize({ width, height: 1000 });
    await site.goto(`${frontend}/products/`, { waitUntil: 'networkidle' });
    const baseline = await measure(site);
    safe(baseline, mobile ? 75 : 25);
    assert.equal(baseline.position, mobile ? 75 : 25);
    assert.equal(baseline.minHeight, mobile ? 360 : 500);
    const productsHTML = await site.locator('#product-list').innerHTML();
    for (const size of mobile ? [260, 520] : [320, 720]) {
      for (const value of [0, 50, 100]) {
        await site.locator('.inner-hero-products').evaluate((hero, { size, value, mobile }) => {
          hero.style.setProperty(mobile ? '--mobile-hero-min-height' : '--desktop-hero-min-height', `${size}px`);
          hero.style.setProperty(mobile ? '--mobile-hero-text-position-y' : '--desktop-hero-text-position-y', String(value));
        }, { size, value, mobile });
        const metrics = await measure(site);
        safe(metrics, value);
        near(metrics.gap, baseline.gap);
        assert.equal(metrics.titleFont, baseline.titleFont);
        assert.equal(metrics.titleColor, baseline.titleColor);
      }
    }
    assert.equal(await site.locator('#product-list').innerHTML(), productsHTML);
    if ([390, 1024, 1440].includes(width)) await site.screenshot({ path: resolve(output, `products-${width}.png`) });
    await site.locator('.inner-hero-products').evaluate((hero, mobile) => {
      hero.style.setProperty(mobile ? '--mobile-hero-min-height' : '--desktop-hero-min-height', mobile ? '260px' : '320px');
      hero.querySelector('h1').textContent = '为每一次旅途提供持久可靠的专业防护'.repeat(6);
      hero.querySelector('.inner-hero-description-layout span').textContent = '根据不同车型与使用环境选择合适的保护，让驾乘更从容。'.repeat(12);
    }, mobile);
    for (const value of [0, 50, 100]) {
      await site.locator('.inner-hero-products').evaluate((hero, { mobile, value }) => hero.style.setProperty(mobile ? '--mobile-hero-text-position-y' : '--desktop-hero-text-position-y', String(value)), { mobile, value });
      const metrics = await measure(site);
      safe(metrics, value);
      assert.ok(metrics.height > metrics.minHeight, 'Long content must expand the Hero');
    }
  }
  await mode(false);
  await editor.getByRole('button', { name: '恢复默认布局', exact: true }).click();
  assert.equal(await position().inputValue(), '100');
  await mode(true);
  assert.equal(await position().inputValue(), '75');
  assert.deepEqual(await editor.locator('.hero-layout-editor .fields').evaluate((node) => [...node.querySelectorAll('input,textarea')].map((input) => input.value)), copy);
} catch (error) {
  failure = error;
  report.error = error.stack;
} finally {
  try {
    if (saved) {
      await unchanged();
      for (let i = 0; i < paths.length; i++) await writeFile(paths[i], originals[i]);
    }
    report.restored = (await Promise.all(paths.map((path) => readFile(path)))).every((bytes, i) => bytes.equals(originals[i]));
    assert.ok(report.restored);
  } catch (error) {
    for (let i = 0; i < paths.length; i++) await writeFile(resolve(output, `original-${i}-${Date.now()}.bak`), originals[i]);
    report.restoreError = error.message;
    failure ||= error;
  }
  if (browser) await browser.close();
  if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
  report.passed = !failure;
  await writeFile(resolve(output, 'results.json'), JSON.stringify(report, null, 2));
}
if (failure) throw failure;
console.log(`PASS: ${report.checks} product Hero layout checks, saved settings survive reload, content restored.`);
