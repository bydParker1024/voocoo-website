import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const source = resolve(root, 'content/site-data.ts');
const output = resolve(root, 'outputs');
const editorURL = process.env.EDITOR_URL || 'http://127.0.0.1:4310';
const siteURL = process.env.SITE_URL || 'http://127.0.0.1:3000';
const pages = [
  { key: 'products', label: '产品', desktop: 431, mobile: 301 },
  { key: 'cases', label: '案例', desktop: 489, mobile: 369 },
  { key: 'stores', label: '门店', desktop: 557, mobile: 447 },
];
const widths = [375, 390, 430, 1366, 1440, 1920];
const originalBytes = await readFile(source);
let lastWritten = originalBytes;
let lastRevision;
let wrote = false;
let restoreUnsafe = false;
let browser;
let failure;
const report = { startedAt: new Date().toISOString(), checks: [], screenshots: [], restored: false };
await mkdir(output, { recursive: true });

const withoutHeroes = (data) => {
  const copy = structuredClone(data);
  delete copy.site.pageHeroes;
  return copy;
};
const near = (actual, expected, label) => assert.ok(Math.abs(actual - expected) <= 1.1, `${label}: ${actual} vs ${expected}`);

try {
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const editor = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const site = await browser.newPage();
  editor.on('dialog', (dialog) => dialog.accept());
  await editor.goto(editorURL, { waitUntil: 'networkidle' });
  const content = async () => {
    const response = await editor.request.get(`${editorURL}/api/content`);
    assert.ok(response.ok(), 'Editor content endpoint must be available');
    return response.json();
  };
  const initial = await content();
  lastRevision = initial.revision;
  assert.ok((await readFile(source)).equals(originalBytes), 'Content changed while initializing; refusing to save');
  const unaffected = withoutHeroes(initial.data);
  let guardedRequest;
  let guardError;
  // The normal Save button remains the only path that writes temporary content.
  await editor.route('**/api/save', async (route) => {
    try {
      guardedRequest = route.request().postDataJSON();
      assert.deepEqual(withoutHeroes(guardedRequest.data), unaffected, 'A save must change only site.pageHeroes');
      assert.equal(guardedRequest.revision, lastRevision, 'Unexpected editor revision');
      assert.ok((await readFile(source)).equals(lastWritten), 'External source change detected before save');
      await route.continue();
    } catch (error) {
      guardError = error;
      await route.abort();
    }
  });

  async function selectHero(page) {
    const branch = editor.locator('#nav > .nav-item').filter({ has: editor.getByRole('button', { name: new RegExp(`^[▾▸] ${page.label}$`) }) });
    const group = branch.locator(':scope > .nav-group');
    if (!await group.isVisible()) await branch.locator(':scope > button').click();
    await group.getByRole('button', { name: '页面 Hero', exact: true }).click();
    await editor.locator('.hero-layout-editor').waitFor();
  }
  async function mode(mobile) {
    await editor.getByRole('button', { name: mobile ? '手机预览' : '桌面预览', exact: true }).click();
  }
  const slider = () => editor.locator('.hero-layout-control').filter({ has: editor.locator('strong', { hasText: /^Hero 高度$/ }) }).locator('input[type="range"]');
  const texts = () => editor.locator('.hero-layout-editor .fields input, .hero-layout-editor .fields textarea').evaluateAll((nodes) => nodes.map((node) => node.value));
  const layout = () => editor.locator('.hero-layout-controls').evaluate((node) => ({
    // Vertical position has its own product-only check; keep this check focused on X and height.
    ranges: [...node.querySelectorAll('input[type="range"]')].slice(0, 3).map((input) => input.value),
    alignments: [...node.querySelectorAll('button.active')].map((button) => button.textContent),
  }));
  async function height(value) {
    await slider().evaluate((input, amount) => {
      input.value = String(amount);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
    assert.equal(await slider().inputValue(), String(value));
    assert.equal(await editor.locator('.hero-layout-preview-frame').evaluate((node) => getComputedStyle(node).minHeight), `${value}px`, 'Height must update the preview before saving');
    assert.equal(await editor.locator('#save').isDisabled(), false, 'Height slider must mark the editor dirty');
    assert.match(await editor.locator('#state').innerText(), /未保存/);
  }
  async function save() {
    guardError = undefined;
    guardedRequest = undefined;
    assert.ok((await readFile(source)).equals(lastWritten), 'External source change detected before save');
    const responsePromise = editor.waitForResponse((response) => new URL(response.url()).pathname === '/api/save', { timeout: 15000 });
    await editor.locator('#save').click();
    let response;
    try { response = await responsePromise; } catch (error) { throw guardError || error; }
    const result = await response.json();
    assert.ok(response.ok(), result.error || 'Save failed');
    const savedBytes = await readFile(source);
    // Record ownership before any further assertions so finally can restore after a failed check.
    lastWritten = savedBytes;
    lastRevision = result.revision;
    wrote = true;
    const current = await content();
    restoreUnsafe = current.revision !== result.revision || JSON.stringify(current.data) !== JSON.stringify(result.data);
    assert.equal(restoreUnsafe, false, 'External write immediately after save; refusing to claim ownership');
    assert.deepEqual(withoutHeroes(result.data), unaffected, 'Save altered data outside pageHeroes');
    assert.deepEqual(result.data.site.pageHeroes, guardedRequest.data.site.pageHeroes);
    await editor.locator('#message').filter({ hasText: '保存成功' }).waitFor();
    assert.equal(await editor.locator('#save').isDisabled(), true);
    assert.match(await editor.locator('#state').innerText(), /已保存/);
    return result.data;
  }

  for (const page of pages) {
    await selectHero(page);
    for (const mobile of [false, true, false]) {
      await mode(mobile);
      assert.equal(await editor.locator('#save').isDisabled(), true, 'Switching page/device must not create unsaved changes');
      assert.equal(await slider().getAttribute('min'), mobile ? '260' : '320');
      assert.equal(await slider().getAttribute('max'), mobile ? '520' : '720');
      const key = mobile ? 'mobileHeroMinHeight' : 'desktopHeroMinHeight';
      assert.equal(Number(await slider().inputValue()), initial.data.site.pageHeroes[page.key][key] ?? (mobile ? 360 : 420));
    }
    report.checks.push({ page: page.key, check: 'ranges, loaded values, clean device/page switches', passed: true });
  }

  for (const page of pages) {
    await selectHero(page);
    const copy = await texts();
    await mode(false);
    await height(page.desktop);
    const desktop = await layout();
    await mode(true);
    await height(page.mobile);
    await editor.getByRole('button', { name: '恢复默认布局', exact: true }).click();
    assert.deepEqual(await layout(), { ranges: ['0', '0', '360'], alignments: ['左对齐', '左对齐'] });
    await mode(false);
    assert.deepEqual(await layout(), desktop, 'Mobile reset must preserve desktop layout');
    await mode(true);
    await height(page.mobile);
    const mobile = await layout();
    await mode(false);
    await editor.getByRole('button', { name: '恢复默认布局', exact: true }).click();
    assert.deepEqual(await layout(), { ranges: page.key === 'products' ? ['50', '50', '420'] : ['0', '0', '420'], alignments: page.key === 'products' ? ['居中', '居中'] : ['左对齐', '左对齐'] });
    await mode(true);
    assert.deepEqual(await layout(), mobile, 'Desktop reset must preserve mobile layout');
    assert.deepEqual(await texts(), copy, 'Reset must preserve eyebrow, title and description');
    await mode(false);
    await height(page.desktop);
    report.checks.push({ page: page.key, check: 'slider dirty; each device resets independently to defaults without changing copy', passed: true });
  }
  const saved = await save();
  await editor.reload({ waitUntil: 'networkidle' });
  for (const page of pages) {
    await selectHero(page);
    for (const mobile of [false, true]) {
      await mode(mobile);
      const expected = mobile ? page.mobile : page.desktop;
      assert.equal(Number(await slider().inputValue()), expected);
      await site.setViewportSize({ width: mobile ? 390 : 1440, height: 1000 });
      await site.goto(`${siteURL}/${page.key}/`, { waitUntil: 'networkidle' });
      const minHeight = await site.locator('.inner-hero-secondary').evaluate((node) => getComputedStyle(node).minHeight);
      assert.equal(minHeight, `${expected}px`, 'The frontend must read the independently saved device height');
      report.checks.push({ page: page.key, check: 'save and refresh', device: mobile ? 'mobile' : 'desktop', minHeight, passed: true });
    }
  }
  for (const page of pages) {
    assert.equal(saved.site.pageHeroes[page.key].desktopHeroMinHeight, page.desktop);
    assert.equal(saved.site.pageHeroes[page.key].mobileHeroMinHeight, page.mobile);
  }

  async function measure(target, preview = false) {
    return target.locator(preview ? '.hero-layout-preview-frame' : '.inner-hero-secondary').evaluate((hero, isPreview) => {
      const titleBlock = hero.querySelector(isPreview ? '.hero-layout-preview-title' : '.inner-hero-title-layout');
      const descriptionBlock = hero.querySelector(isPreview ? '.hero-layout-preview-description' : '.inner-hero-description-layout');
      const eyebrow = titleBlock.querySelector('p');
      const title = titleBlock.querySelector(isPreview ? 'h2' : 'h1');
      const description = descriptionBlock.querySelector(isPreview ? 'p' : 'span');
      const bounds = hero.getBoundingClientRect();
      const rect = (node) => {
        const value = node.getBoundingClientRect();
        return { x: value.x - bounds.x, y: value.y - bounds.y, width: value.width, height: value.height, bottom: value.bottom - bounds.y, right: value.right - bounds.x };
      };
      const style = (node) => {
        const value = getComputedStyle(node);
        return Object.fromEntries(['fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textAlign'].map((key) => [key, value[key]]));
      };
      const css = getComputedStyle(hero);
      return {
        width: bounds.width, height: bounds.height, minHeight: Number.parseFloat(css.minHeight),
        nextSectionY: isPreview ? null : hero.nextElementSibling.getBoundingClientRect().top - bounds.top,
        padding: ['Top', 'Right', 'Bottom', 'Left'].map((side) => Number.parseFloat(css[`padding${side}`])),
        overflowX: hero.scrollWidth > hero.clientWidth + 1,
        overflowY: hero.scrollHeight > hero.clientHeight + 1,
        documentOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        eyebrow: rect(eyebrow), title: rect(title), titleBlock: rect(titleBlock), description: rect(description), descriptionBlock: rect(descriptionBlock),
        fonts: { eyebrow: style(eyebrow), title: style(title), description: style(description) },
      };
    }, preview);
  }
  function safeLayout(metrics, label) {
    assert.equal(metrics.overflowX, false, `${label}: Hero must not overflow horizontally`);
    assert.equal(metrics.overflowY, false, `${label}: Hero must grow instead of clipping`);
    assert.equal(metrics.documentOverflow, false, `${label}: Document must not overflow horizontally`);
    if (metrics.nextSectionY !== null) assert.ok(metrics.nextSectionY >= metrics.height - 1, `${label}: Next section must not overlap Hero`);
    assert.ok(metrics.eyebrow.y >= metrics.padding[0] - 1, `${label}: Preserve top padding`);
    assert.ok(metrics.descriptionBlock.bottom <= metrics.height - metrics.padding[2] + 1, `${label}: Preserve bottom padding`);
    assert.ok(metrics.eyebrow.bottom <= metrics.title.y + 1, `${label}: Eyebrow overlaps title`);
    assert.ok(metrics.titleBlock.bottom <= metrics.descriptionBlock.y + 1, `${label}: Title overlaps description`);
    for (const key of ['eyebrow', 'title', 'description', 'titleBlock', 'descriptionBlock']) {
      const box = metrics[key];
      assert.ok(box.x >= -1 && box.right <= metrics.width + 1, `${label}: ${key} leaves Hero horizontally`);
      assert.ok(box.y >= -1 && box.bottom <= metrics.height + 1, `${label}: ${key} is clipped vertically`);
    }
  }
  async function comparePreview(page) {
    await selectHero(page);
    await mode(true);
    await site.setViewportSize({ width: 390, height: 1000 });
    await site.goto(`${siteURL}/${page.key}/`, { waitUntil: 'networkidle' });
    await editor.evaluate(() => document.fonts.ready);
    await site.evaluate(() => document.fonts.ready);
    const actual = await measure(site);
    const preview = await measure(editor, true);
    near(preview.width, 390, 'Mobile preview viewport');
    for (const property of ['width', 'height', 'minHeight']) near(preview[property], actual[property], `${page.key} preview ${property}`);
    preview.padding.forEach((value, index) => near(value, actual.padding[index], `${page.key} preview padding ${index}`));
    assert.deepEqual(preview.fonts, actual.fonts, `${page.key}: Preview typography must match the frontend at 390px`);
    for (const block of ['eyebrow', 'title', 'titleBlock', 'description', 'descriptionBlock']) {
      for (const property of ['x', 'y', 'width', 'height']) near(preview[block][property], actual[block][property], `${page.key} preview ${block}.${property}`);
    }
    safeLayout(actual, page.key);
    safeLayout(preview, `${page.key} preview`);
    report.checks.push({ page: page.key, check: '390px preview matches frontend padding, typography and positions', actual, preview, passed: true });
  }
  for (const page of pages) await comparePreview(page);

  // Save only minimum heights for the stress pass; long copy exists only in the test DOM.
  for (const page of pages) {
    await selectHero(page);
    await mode(false);
    await height(320);
    await mode(true);
    await height(260);
  }
  await save();
  for (const page of pages) {
    for (const width of widths) {
      await site.setViewportSize({ width, height: 1000 });
      await site.goto(`${siteURL}/${page.key}/`, { waitUntil: 'networkidle' });
      await site.evaluate(() => document.fonts.ready);
      const normal = await measure(site);
      assert.equal(normal.minHeight, width <= 800 ? 260 : 320);
      safeLayout(normal, `${page.key} ${width}px normal`);
      for (const lines of [2, 3, 4]) {
        const copy = await site.locator('.inner-hero-secondary').evaluate((hero, targetLines) => {
          const title = hero.querySelector('h1');
          const description = hero.querySelector('.inner-hero-description-layout span');
          const phrase = '全面隔热持久防护舒适驾乘';
          const lineCount = () => {
            const range = document.createRange();
            range.selectNodeContents(title);
            return new Set([...range.getClientRects()].filter((rect) => rect.width > 0).map((rect) => Math.round(rect.top))).size;
          };
          for (let length = 2; length <= 600; length++) {
            title.textContent = phrase.repeat(Math.ceil(length / phrase.length)).slice(0, length);
            if (lineCount() >= targetLines) break;
          }
          description.textContent = '针对不同车型与使用场景，提供清晰舒适的视野和可靠的日常防护，让每一次出行都更加从容。'.repeat(7);
          return { title: title.textContent, titleLines: lineCount(), descriptionLength: description.textContent.length };
        }, lines);
        assert.equal(copy.titleLines, lines, `${page.key} ${width}px must exercise exactly ${lines} title lines`);
        const metrics = await measure(site);
        safeLayout(metrics, `${page.key} ${width}px ${lines} lines`);
        assert.ok(metrics.height > metrics.minHeight + 1, 'Long copy must grow the Hero beyond its minimum height');
        report.checks.push({ page: page.key, width, check: 'long title and description at minimum height', ...copy, metrics, passed: true });
        if (width === 390 && lines === 4) {
          const path = resolve(output, `hero-height-${page.key}-390-long.png`);
          await site.locator('.inner-hero-secondary').screenshot({ path });
          report.screenshots.push(path);
        }
      }
    }
  }
} catch (error) {
  failure = error;
  report.error = error.stack || String(error);
} finally {
  try {
    const current = await readFile(source);
    if (wrote && (restoreUnsafe || !current.equals(lastWritten))) {
      // Keep the recoverable original, but never overwrite somebody else's newer work.
      const backup = resolve(output, 'hero-height-original-site-data.ts.bak');
      await writeFile(backup, originalBytes, { flag: 'wx' });
      throw Error(`Source changed outside this test; automatic restore skipped. Original bytes: ${backup}`);
    }
    if (wrote) await writeFile(source, originalBytes);
    report.restored = (await readFile(source)).equals(originalBytes);
    assert.ok(report.restored, 'Original source bytes were not restored');
  } catch (error) {
    report.restoreError = error.stack || String(error);
    failure ||= error;
  }
  if (browser) await browser.close();
  report.finishedAt = new Date().toISOString();
  report.passed = !failure;
  await writeFile(resolve(output, 'hero-height-results.json'), JSON.stringify(report, null, 2) + '\n');
}
if (failure) throw failure;
console.log(`PASS: ${report.checks.length} Hero checks; original content bytes restored. See outputs/hero-height-results.json.`);
