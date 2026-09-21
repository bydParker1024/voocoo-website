// Run against an isolated 300–500 case fixture and its static build preview.
// CASE_SITE_URL=http://127.0.0.1:4188 CASE_EDITOR_URL=http://127.0.0.1:4318
// PLAYWRIGHT_PATH may point to an existing Playwright installation. No writes reach the API.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const siteOrigin = process.env.CASE_SITE_URL || 'http://127.0.0.1:4188';
const editorOrigin = process.env.CASE_EDITOR_URL || 'http://127.0.0.1:4318';
const output = path.resolve(process.env.CASE_CHECK_OUTPUT || fileURLToPath(new URL('../../outputs/case-scalability', import.meta.url)));
await mkdir(output, { recursive: true });
async function content() {
  const response = await fetch(editorOrigin + '/api/content');
  assert.equal(response.status, 200, 'isolated editor must be running');
  return response.json();
}
const baseline = await content();
const cases = baseline.data.cases;
assert(cases.length >= 300 && cases.length <= 600, 'use the isolated capacity fixture');
assert(cases.every(item => /^capacity-case-\d+$/.test(item.id)), 'refusing to test non-fixture content');
assert(cases.every(item => item.images.length >= 9 && item.images.length <= 12));
const first = cases[0], second = cases[1];
const products = baseline.data.products;
const brands = baseline.data.carBrands;
const brand = brands.find(item => item.id === first.brandId);
const filtered = cases.filter(item => item.productId === first.productId && item.brandId === first.brandId);
const report = { fixture: { cases: cases.length, photos: cases.reduce((sum, item) => sum + item.images.length, 0) }, checks: [], metrics: {}, errors: [], writesBlocked: [] };
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true });
const siteContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const editorContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const site = await siteContext.newPage();
const editor = await editorContext.newPage();
const imageRequests = { site: [], editor: [] };
for (const [name, page] of [['site', site], ['editor', editor]]) {
  page.on('pageerror', error => report.errors.push(`${name}: ${error.message}`));
  page.on('request', request => {
    if (request.resourceType() === 'image') imageRequests[name].push(request.url());
  });
  page.on('response', response => {
    if (response.status() >= 400) report.errors.push(`${name}: HTTP ${response.status()} ${response.url()}`);
  });
}
await editor.addInitScript(() => {
  localStorage.setItem('voocoo-editor-section', 'cases.manage');
  localStorage.setItem('voocoo-editor-case-view', 'thumb');
});
editor.on('dialog', dialog => dialog.accept());
let mockUploadPath = first.images.at(-1);
let mockUploads = 0;
let savedDraft;
await editor.route('**/api/**', async route => {
  const request = route.request(), url = new URL(request.url());
  if (request.method() !== 'GET') {
    if (url.pathname === '/api/upload') {
      mockUploads++;
      return route.fulfill({ json: { success: true, path: mockUploadPath } });
    }
    if (url.pathname === '/api/save') {
      savedDraft = request.postDataJSON().data;
      return route.fulfill({ json: { success: true, data: savedDraft, revision: baseline.revision, warnings: [] } });
    }
    report.writesBlocked.push(url.pathname);
    return route.fulfill({ status: 403, json: { error: 'Capacity check does not save or delete server data.' } });
  }
  // Query suffixes distinguish fixture photos without copying thousands of files.
  // Metadata validates filesystem paths, so only this synthetic lookup is mocked.
  if (url.pathname === '/api/asset' && url.searchParams.get('path')?.includes('?case=')) {
    return route.fulfill({ json: { success: true, size: 1024, references: [] } });
  }
  return route.continue();
});
const cardIds = () => site.locator('.case-list-card a').evaluateAll(nodes => nodes.map(node => new URL(node.href).pathname.split('/').filter(Boolean).at(-1)));
async function waitCards(items) {
  const ids = items.map(item => item.id);
  await site.waitForFunction(expected => JSON.stringify([...document.querySelectorAll('.case-list-card a')].map(node => new URL(node.href).pathname.split('/').filter(Boolean).at(-1))) === JSON.stringify(expected), ids);
  assert.deepEqual(await cardIds(), ids);
}
async function pageStats(page, selector) {
  return page.locator(selector).evaluate(node => {
    const images = [...node.querySelectorAll('img')];
    return { elements: node.querySelectorAll('*').length, imageElements: images.length, uniqueImages: new Set(images.map(img => img.getAttribute('src'))).size, eagerImages: images.filter(img => img.loading === 'eager').length, lazyImages: images.filter(img => img.loading === 'lazy').length };
  });
}
const fixtureRequests = requests => [...new Set(requests.filter(url => new URL(url).searchParams.has('case')))];
const rows = editor.locator('.manager-row.case-manager-row');
const photos = editor.locator('.case-image-card');
const uploadFile = { name: 'capacity-check.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jL1sAAAAASUVORK5CYII=', 'base64') };
const photoSources = () => photos.locator('img').evaluateAll(nodes => nodes.map(node => node.getAttribute('src')));
const editorSearch = () => editor.getByRole('searchbox', { name: '搜索案例' });
async function openCase(item) {
  await editorSearch().fill(item.id);
  assert.equal(await rows.count(), 1);
  await rows.getByRole('button', { name: '编辑', exact: true }).click();
  await photos.last().waitFor();
  await editor.waitForLoadState('networkidle');
}
async function returnToList() {
  await editor.getByRole('button', { name: '返回案例列表', exact: true }).click();
  await editorSearch().waitFor();
  assert.equal(await photos.count(), 0);
  assert.equal(await editor.locator('#content img').count(), 0);
}
async function captureDraft() {
  savedDraft = undefined;
  await editor.locator('#save').click();
  await editor.getByText('保存成功。', { exact: true }).waitFor();
  assert(savedDraft, 'save payload captured in browser route; no request reaches server');
  const item = savedDraft.cases.find(value => value.id === first.id);
  assert(item.previewImages.every(src => item.images.includes(src)), 'preview paths remain part of the case gallery');
  return item;
}
try {
  let start = performance.now();
  await site.goto(siteOrigin + '/cases/', { waitUntil: 'networkidle' });
  await waitCards(cases.slice(0, 9));
  report.metrics.listOpenMs = Math.round(performance.now() - start);
  report.metrics.list = await pageStats(site, '.case-list');
  report.metrics.listInitialImageRequests = fixtureRequests(imageRequests.site).length;
  assert.equal(report.metrics.list.imageElements, 27);
  assert.equal(report.metrics.list.eagerImages, 3);
  assert.equal(report.metrics.list.lazyImages, 24);
  for (const card of await site.locator('.case-list-card').all()) await card.scrollIntoViewIfNeeded();
  await site.waitForLoadState('networkidle');
  const listRequests = fixtureRequests(imageRequests.site);
  assert(listRequests.length <= 27, 'list only requests rendered previews');
  assert(listRequests.every(url => Number(new URL(url).searchParams.get('image')) <= 3), 'list must not request detail-only photos');
  report.metrics.listAfterScrollImageRequests = listRequests.length;
  report.checks.push('List: 9 cards, 27 preview images, 3 eager / 24 lazy, no images 4–12 requested');
  await site.locator('.case-pagination').getByRole('button', { name: '下一页', exact: true }).click();
  await waitCards(cases.slice(9, 18));
  assert.equal(new URL(site.url()).searchParams.get('page'), '2');
  await site.goto(siteOrigin + '/cases/?page=12', { waitUntil: 'networkidle' });
  await waitCards(cases.slice(99, 108));
  await site.locator('.case-filters select').selectOption(first.productId);
  await waitCards(cases.filter(item => item.productId === first.productId).slice(0, 9));
  assert.equal(new URL(site.url()).searchParams.has('page'), false);
  await site.locator('.case-pagination').getByRole('button', { name: '下一页', exact: true }).click();
  await site.getByPlaceholder('搜索品牌', { exact: true }).click();
  await site.getByRole('option', { name: brand.name, exact: true }).click();
  await waitCards(filtered.slice(0, 9));
  assert.equal(new URL(site.url()).searchParams.has('page'), false);
  assert.equal(await site.locator('.case-pagination [aria-current="page"]').textContent(), '1');
  const unusedProduct = products.find(product => !cases.some(item => item.productId === product.id));
  const unusedBrand = brands.find(value => !cases.some(item => item.productId === first.productId && item.brandId === value.id));
  assert(unusedProduct || unusedBrand, 'fixture needs an unused product or brand for empty-state coverage');
  if (unusedProduct) await site.locator('.case-filters select').selectOption(unusedProduct.id);
  else {
    await site.getByPlaceholder('搜索品牌', { exact: true }).click();
    await site.getByRole('option', { name: unusedBrand.name, exact: true }).click();
  }
  await site.getByText('暂无符合筛选条件的案例', { exact: true }).waitFor();
  assert.equal(await site.locator('.case-list-card').count(), 0);
  await site.getByRole('button', { name: '重置筛选', exact: true }).click();
  await waitCards(cases.slice(0, 9));
  await site.screenshot({ path: path.join(output, 'case-list.png') });
  report.checks.push('Pagination, restored page=12, product + brand AND, filter returns page 1, empty state and reset');

  imageRequests.site = [];
  await site.goto(`${siteOrigin}/cases/${first.id}/`, { waitUntil: 'networkidle' });
  report.metrics.detail = await pageStats(site, '.case-gallery');
  assert.equal(report.metrics.detail.imageElements, first.images.length);
  assert.equal(report.metrics.detail.eagerImages, 1);
  assert.equal(report.metrics.detail.lazyImages, first.images.length - 1);
  assert(await site.locator('.case-gallery img').evaluateAll(nodes => nodes.every(node => node.width > 0 && node.height > 0)));
  report.metrics.detailInitialImageRequests = fixtureRequests(imageRequests.site).length;
  await site.locator('.case-gallery-item').first().click();
  await site.getByRole('dialog').waitFor();
  await site.getByRole('button', { name: '下一张', exact: true }).click();
  assert.match(await site.locator('.case-lightbox b').textContent(), /^02 \/ /);
  await site.keyboard.press('ArrowLeft');
  assert.match(await site.locator('.case-lightbox b').textContent(), /^01 \/ /);
  await site.keyboard.press('Escape');
  assert.equal(await site.getByRole('dialog').count(), 0);
  for (const photo of await site.locator('.case-gallery-item').all()) await photo.scrollIntoViewIfNeeded();
  await site.waitForLoadState('networkidle');
  const detailRequests = fixtureRequests(imageRequests.site);
  assert(detailRequests.every(url => new URL(url).searchParams.get('case') === '001'));
  assert(detailRequests.length <= first.images.length);
  report.metrics.detailAfterScrollImageRequests = detailRequests.length;
  await site.screenshot({ path: path.join(output, 'case-detail.png') });
  report.checks.push('Detail: only current case photos, first eager / remaining lazy, dimensions reserved, lightbox navigation and Escape');

  start = performance.now();
  await editor.goto(editorOrigin, { waitUntil: 'networkidle' });
  await editorSearch().waitFor();
  report.metrics.editorOpenMs = Math.round(performance.now() - start);
  assert.equal(await rows.count(), 25);
  assert.equal(await photos.count(), 0);
  report.metrics.editorList = await pageStats(editor, '#content');
  assert.equal(report.metrics.editorList.imageElements, 0);
  assert.equal(fixtureRequests(imageRequests.editor).length, 0);
  await editor.locator('.case-manager-pagination').getByRole('button', { name: '下一页', exact: true }).click();
  assert.match(await rows.first().textContent(), new RegExp(cases[25].id));
  for (const term of [first.model, first.id]) {
    await editorSearch().fill(term);
    assert.equal(await rows.count(), 1);
    assert((await rows.first().textContent()).includes(first.id));
  }
  for (const term of [brand.name, products.find(item => item.id === first.productId).name]) {
    await editorSearch().fill(term);
    assert((await rows.count()) > 0 && (await rows.count()) <= 25);
  }
  await editorSearch().fill('no-matching-capacity-case');
  assert.equal(await rows.count(), 0);
  await editor.getByText('没有匹配案例，请调整搜索或筛选条件。', { exact: true }).waitFor();
  await editorSearch().fill('');
  await editor.getByRole('combobox', { name: '全部产品', exact: true }).selectOption(first.productId);
  await editor.getByRole('combobox', { name: '全部品牌', exact: true }).selectOption(first.brandId);
  assert.equal(await rows.count(), Math.min(25, filtered.length));
  const displayedRows = await rows.allTextContents();
  for (let index = 0; index < displayedRows.length; index++) assert(displayedRows[index].includes(filtered[index].id));
  assert.match(await editor.locator('.case-manager-pagination').textContent(), /第 1 \//);
  await editor.getByRole('combobox', { name: '全部产品', exact: true }).selectOption('');
  await editor.getByRole('combobox', { name: '全部品牌', exact: true }).selectOption('');
  await editor.screenshot({ path: path.join(output, 'editor-case-list.png') });
  report.checks.push('Editor: 25 text rows, no photo DOM/requests, pagination, model/ID/brand/product search, AND filters and empty state');

  await openCase(first);
  assert.equal(await photos.count(), first.images.length);
  assert.deepEqual(await photoSources(), first.images);
  report.metrics.editorDetail = await pageStats(editor, '#content');
  assert.equal(report.metrics.editorDetail.uniqueImages, first.images.length);
  await editor.locator('[data-path="cases.0.title"]').fill(first.title + ' browser-check');
  await editor.locator('[data-path="cases.0.title"]').fill(first.title);
  await photos.first().getByRole('button', { name: '下移', exact: true }).click();
  assert.deepEqual((await photoSources()).slice(0, 2), [first.images[1], first.images[0]]);
  await photos.nth(1).getByRole('button', { name: '上移', exact: true }).click();
  assert.deepEqual(await photoSources(), first.images);
  await photos.last().getByRole('button', { name: '删除', exact: true }).click();
  assert.equal(await photos.count(), first.images.length - 1);
  // The response is mocked; neither an image file nor content is written to disk.
  await editor.locator('input[type="file"][multiple]').setInputFiles(uploadFile);
  await editor.waitForFunction(expected => document.querySelectorAll('.case-image-card').length === expected, first.images.length);
  assert.equal(mockUploads, 1);
  assert.deepEqual(await photoSources(), first.images);
  mockUploadPath = first.images[0] + '&replacement=1';
  await photos.first().locator('input[type="file"]').setInputFiles(uploadFile);
  await editor.getByText('图片已上传，当前修改待保存。', { exact: true }).waitFor();
  const replaced = await captureDraft();
  assert.equal(replaced.images[0], mockUploadPath);
  assert(replaced.previewImages.includes(mockUploadPath));
  assert(!replaced.previewImages.includes(first.images[0]));
  await photos.first().getByRole('button', { name: '清空图片字段', exact: true }).click();
  const cleared = await captureDraft();
  assert.equal(cleared.images[0], '');
  assert(!cleared.previewImages.includes(mockUploadPath));
  mockUploadPath = first.images[0];
  await photos.first().locator('input[type="file"]').setInputFiles(uploadFile);
  await editor.getByText('图片已上传，当前修改待保存。', { exact: true }).waitFor();
  assert.deepEqual(await photoSources(), first.images);
  await editor.getByRole('button', { name: '展开全部', exact: true }).click();
  assert.equal(await editor.locator('.case-image-grid.expanded').count(), 1);
  await editor.getByRole('button', { name: '缩略图', exact: true }).click();
  await editor.screenshot({ path: path.join(output, 'editor-case-images.png') });
  await returnToList();
  await openCase(second);
  assert.deepEqual(await photoSources(), second.images, 'editing one case does not change another');
  await returnToList();
  report.checks.push('Single-case editor: 12 unique photos, title input, reorder/delete/add/replace/clear; preview references remain valid (mocked upload/save only), thumbnail/expanded views, independent second case');

  const cdp = await editorContext.newCDPSession(editor);
  async function memorySample() {
    await editor.waitForLoadState('networkidle');
    await cdp.send('HeapProfiler.collectGarbage');
    const heap = await cdp.send('Runtime.getHeapUsage');
    const dom = await cdp.send('Memory.getDOMCounters');
    return { usedHeapBytes: heap.usedSize, ...dom, renderedElements: await editor.locator('*').count() };
  }
  await editorSearch().fill('');
  const samples = [await memorySample()];
  for (let index = 0; index < 10; index++) {
    const item = cases[index % cases.length];
    await openCase(item);
    assert.deepEqual(await photoSources(), item.images);
    await returnToList();
    await editorSearch().fill('');
    samples.push(await memorySample());
  }
  report.metrics.editorMemory = { samples, retainedHeapGrowthBytes: samples.at(-1).usedHeapBytes - samples[0].usedHeapBytes, note: 'Chromium heap after forced GC, same list state; bounded smoke check, not a long-session leak proof.' };
  assert(samples.at(-1).usedHeapBytes < samples[0].usedHeapBytes * 1.3 + 2 * 1024 * 1024, 'heap must not grow markedly after 10 switches');
  assert(samples.at(-1).nodes <= samples[0].nodes * 1.1 + 100, 'detached DOM must not accumulate');
  assert.equal(samples.at(-1).renderedElements, samples[0].renderedElements);
  await cdp.detach();
  assert.deepEqual(report.errors, [], 'browser exceptions or failed resources');
  assert.deepEqual(report.writesBlocked, [], 'all mutations must be explicitly mocked');
  report.checks.push('Ten edit/list switches: stable rendered DOM and bounded retained heap after GC');
  report.passed = true;
} catch (error) {
  report.passed = false;
  report.failure = error.stack || error.message;
  await Promise.allSettled([site.screenshot({ path: path.join(output, 'site-failure.png') }), editor.screenshot({ path: path.join(output, 'editor-failure.png') })]);
  throw error;
} finally {
  const latest = await content();
  report.contentUnchanged = latest.revision === baseline.revision && JSON.stringify(latest.data) === JSON.stringify(baseline.data);
  report.metrics.totalUniqueImageRequests = { site: new Set(imageRequests.site).size, editor: new Set(imageRequests.editor).size };
  await writeFile(path.join(output, 'browser-results.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  assert(report.contentUnchanged, 'isolated content remained byte-for-byte equivalent through API');
  console.log(JSON.stringify(report, null, 2));
}
