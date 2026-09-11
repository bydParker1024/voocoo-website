// Developer-only QA. Set PLAYWRIGHT_PATH to an available Playwright installation.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(import.meta.dirname, '../../weika-website-release');
const out = path.resolve(import.meta.dirname, '../checks');
await mkdir(out, { recursive: true });
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.rsc': 'text/x-component', '.mp4': 'video/mp4', '.webm': 'video/webm' };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://qa.invalid').pathname);
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname.endsWith('/') ? `${pathname}index.html` : pathname));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end(await readFile(path.join(root, '404.html'))); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: process.env.QA_BROWSER || 'msedge', headless: true });
const results = [];
try {
  for (const width of [360, 390, 414, 768, 1366, 1440, 1920]) {
    const context = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 1000 }, isMobile: width <= 414, hasTouch: width <= 414, deviceScaleFactor: width <= 414 ? 2 : 1 });
    const page = await context.newPage();
    const errors = [], failed = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
    page.on('requestfailed', r => failed.push(r.url() + ' ' + r.failure()?.errorText));
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '同意', exact: true }).click();
    assert.equal(await page.locator('h1').count(), 1);
    await page.getByRole('button', { name: '暂停轮播' }).click();
    await page.getByRole('button', { name: '下一张', exact: true }).click();
    assert.equal(await page.locator('.hero-slide.active').getAttribute('class'), 'hero-slide slide-1 active');
    await page.getByRole('button', { name: '上一张', exact: true }).click();
    if (width <= 800) {
      await page.getByRole('button', { name: '打开菜单' }).click();
      await page.locator('.mobile-panel summary').first().click();
      await page.locator('.mobile-panel button').first().click();
    } else {
      await page.locator('.nav-item').first().hover();
      await page.locator('.mega-menu').waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: '探索产品' }).first().click();
    }
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    assert.equal(await page.getByRole('dialog').count(), 0);
    await page.getByRole('button', { name: '观看唯卡品牌影片' }).click();
    await page.getByText('唯卡品牌影片即将上线，敬请期待。').waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    for (const button of await page.locator('footer button').all()) {
      await button.click();
      if (await page.getByRole('dialog').count()) { await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({ state: 'detached' }); }
    }
    for (const button of await page.locator('.news-image').all()) { await button.click(); await page.getByRole('dialog').waitFor(); await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({ state: 'detached' }); }
    await page.locator('footer').scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    const metrics = await page.evaluate(() => ({
      viewport: innerWidth, scroll: document.documentElement.scrollWidth,
      images: [...document.images].map(i => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, natural: [i.naturalWidth, i.naturalHeight] })),
      backgrounds: [...document.querySelectorAll('*')].map(e => getComputedStyle(e).backgroundImage).filter(v => v !== 'none'),
    }));
    assert(metrics.scroll <= metrics.viewport, JSON.stringify(metrics));
    assert(metrics.images.every(i => i.ok), 'Broken image: ' + JSON.stringify(metrics.images));
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({ path: path.join(out, `release-${width}${process.env.QA_BROWSER ? '-' + process.env.QA_BROWSER : ''}.png`), fullPage: true });
    if (width === 1440) {
      await page.getByRole('button', { name: '播放轮播' }).click();
      await page.waitForFunction(() => document.querySelector('.hero-slide.active')?.classList.contains('slide-1'), { timeout: 9000 });
      await page.getByRole('button', { name: '暂停轮播' }).click();
    }
    assert.deepEqual(errors, [], 'Console errors');
    assert.deepEqual(failed, [], 'Network failures');
    results.push({ width, ...metrics, errors, failed });
    await context.close();
  }
  // Every shipped file is served from Release, including assets not initially visible.
  const request = await browser.newContext();
  async function verifyFiles(dir) {
    for (const f of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, f.name);
      if (f.isDirectory()) await verifyFiles(full);
      else assert.equal((await request.request.get(origin + '/' + path.relative(root, full).split(path.sep).map(encodeURIComponent).join('/'))).status(), 200);
    }
  }
  await verifyFiles(root);
  assert.equal((await request.request.get(origin + '/missing/page')).status(), 404);
  const dev = await request.newPage();
  await dev.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  assert.equal(await dev.locator('h1').count(), 1);
  await dev.getByRole('button', { name: '下一张', exact: true }).click();
  assert((await dev.locator('.hero-slide.active').getAttribute('class')).includes('slide-1'));
  for (const [route, title] of [['/products/', '产品介绍｜VooCoo 唯卡'], ['/cases/', '案例分享｜VooCoo 唯卡'], ['/stores/', '门店查询｜VooCoo 唯卡']]) {
    const page = await request.newPage();
    const routeErrors = [], routeFailures = [];
    page.on('pageerror', error => routeErrors.push(error.message));
    page.on('response', response => { if (response.status() >= 400) routeFailures.push(`${response.status()} ${response.url()}`); });
    await page.goto(origin + route, { waitUntil: 'networkidle' });
    assert.equal(await page.title(), title);
    assert.equal(await page.locator('h1').count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(routeErrors, []);
    assert.deepEqual(routeFailures, []);
    await page.goto('http://localhost:3000' + route, { waitUntil: 'networkidle' });
    assert.equal(await page.title(), title);
    await page.goBack();
    await page.goForward();
    await page.screenshot({ path: path.join(out, `route-${route.split('/')[1]}${process.env.QA_BROWSER ? '-' + process.env.QA_BROWSER : ''}.png`), fullPage: true });
  }
  for (const route of ['/products/', '/cases/', '/stores/']) {
    for (const width of [320, 390, 430, 1280, 1920]) {
      const context = await browser.newContext({ viewport: { width, height: width < 800 ? 844 : 1000 }, isMobile: width < 800, hasTouch: width < 800 });
      const page = await context.newPage();
      const errors = [], failures = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
      await page.goto(origin + route, { waitUntil: 'networkidle' });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${route} ${width}px overflow`);
      assert.equal(await page.locator('h1').count(), 1);
      assert.deepEqual(errors, []); assert.deepEqual(failures, []);
      await context.close();
    }
  }
  await request.close();
  await writeFile(path.join(out, `browser-results${process.env.QA_BROWSER ? '-' + process.env.QA_BROWSER : ''}.json`), JSON.stringify({ browser: browser.version(), results, allReleaseFilesHTTP200: true, missingPathHTTP404: true, developmentInteraction: true }, null, 2));
  console.log(`PASS: ${results.length} viewport/device contexts; images, navigation, dialogs, carousel, console, all Release files, 404 and development interaction.`);
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
