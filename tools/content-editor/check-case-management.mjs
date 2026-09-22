import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { startEditor } from './server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = resolve(import.meta.dirname, '../..');
const source = resolve(root, 'content/site-data.ts');
const summaries = resolve(root, 'content/case-summaries.ts');
const original = await readFile(source);
const originalSummaries = await readFile(summaries);
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
let owned = digest(original), browser, server, failure;

try {
  server = await startEditor(0);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const initial = await (await fetch(`${origin}/api/content`)).json();
  const post = async (data, revision) => {
    const response = await fetch(`${origin}/api/save`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Editor-Token': initial.token }, body: JSON.stringify({ data, revision }) });
    const result = await response.json(); assert.ok(response.ok, result.error); return result;
  };
  const data = structuredClone(initial.data);
  const prototype = data.cases[0];
  assert.ok(prototype, 'Need one existing case for the temporary test data');
  const imageSnapshots = await Promise.all([...new Set([...prototype.images, ...prototype.previewImages])].map(async (image) => ({ image, bytes: await readFile(resolve(root, `public${image}`)) })));
  const product = data.products[0]; const brand = data.carBrands[0];
  data.cases = Array.from({ length: 30 }, (_, index) => ({ ...structuredClone(prototype), id: `qa-case-${index + 1}`, title: `QA Case ${index + 1}`, productId: product.id, product: product.name, brandId: brand.id, model: `QA Model ${index + 1}` }));
  let saved = await post(data, initial.revision); owned = digest(await readFile(source));
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  let accept = true, dialogs = [];
  page.on('dialog', (dialog) => { dialogs.push(dialog.message()); return accept ? dialog.accept() : dialog.dismiss(); });
  await page.addInitScript(() => localStorage.setItem('voocoo-editor-section', 'cases.manage'));
  await page.goto(origin, { waitUntil: 'networkidle' });
  const rows = () => page.locator('.case-manager-table .manager-row');
  const headerCheckbox = () => page.getByRole('checkbox', { name: '全选当前页' });
  const selected = () => page.getByRole('checkbox', { name: /选择案例/ });
  const summary = () => page.locator('.case-manager > .hint').first();
  const batch = () => page.getByRole('button', { name: '批量删除', exact: true });
  assert.equal(await rows().count(), 25); assert.equal(await batch().isDisabled(), true);
  await selected().first().check();
  assert.equal(await headerCheckbox().evaluate((node) => ({ checked: node.checked, indeterminate: node.indeterminate })).then((state) => state.indeterminate && !state.checked), true);
  assert.match(await page.locator('.case-selection-actions').innerText(), /已选择 1 项/);
  await headerCheckbox().check(); assert.equal(await selected().count(), 25); assert.match(await page.locator('.case-selection-actions').innerText(), /已选择 25 项/);
  await headerCheckbox().uncheck(); assert.equal(await selected().evaluateAll((items) => items.every((item) => !item.checked)), true);

  await page.getByRole('button', { name: '下一页', exact: true }).click();
  assert.equal(await rows().count(), 5); await headerCheckbox().check();
  dialogs = []; await batch().click();
  assert.deepEqual(dialogs, ['确定永久删除已选择的 5 个案例吗？\n此操作不可撤销。']);
  assert.match(await summary().innerText(), /共 25 个案例，匹配 25 个/); assert.match(await page.locator('.case-manager-pagination').innerText(), /第 1 \/ 1 页/); assert.match(await page.locator('.case-selection-actions').innerText(), /已选择 0 项/);

  const search = page.getByRole('searchbox', { name: '搜索案例' }); await search.fill('QA Case');
  await selected().nth(0).check(); await selected().nth(1).check(); dialogs = []; await batch().click();
  assert.deepEqual(dialogs, ['确定永久删除已选择的 2 个案例吗？\n此操作不可撤销。']);
  assert.equal(await search.inputValue(), 'QA Case'); assert.match(await summary().innerText(), /共 23 个案例，匹配 23 个/);

  const productFilter = page.getByRole('combobox', { name: '全部产品' }); const brandFilter = page.getByRole('combobox', { name: '全部品牌' });
  await productFilter.selectOption(product.id); await brandFilter.selectOption(brand.id);
  const beforeCancel = await rows().count(); accept = false; dialogs = []; await page.getByRole('button', { name: '删除', exact: true }).first().click();
  assert.deepEqual(dialogs, ['确定删除案例「QA Case 3」吗？\n此操作不可撤销。']); assert.equal(await rows().count(), beforeCancel);
  accept = true; dialogs = []; await page.getByRole('button', { name: '删除', exact: true }).first().click();
  assert.deepEqual(dialogs, ['确定删除案例「QA Case 3」吗？\n此操作不可撤销。']);
  assert.equal(await productFilter.inputValue(), product.id); assert.equal(await brandFilter.inputValue(), brand.id); assert.match(await summary().innerText(), /共 22 个案例，匹配 22 个/);

  await page.locator('#save').click(); await page.locator('#message').filter({ hasText: '保存成功' }).waitFor();
  saved = await (await fetch(`${origin}/api/content`)).json(); owned = digest(await readFile(source));
  assert.equal(saved.data.cases.length, 22);
  assert.equal(saved.data.cases.some((item) => ['qa-case-1', 'qa-case-2', 'qa-case-3', 'qa-case-26', 'qa-case-27', 'qa-case-28', 'qa-case-29', 'qa-case-30'].includes(item.id)), false);
  assert.equal(saved.data.cases.every((item) => /^qa-case-\d+$/.test(item.id)), true);
  for (const { image, bytes } of imageSnapshots) assert.equal(digest(await readFile(resolve(root, `public${image}`))), digest(bytes), `Image must remain after deleting its case record: ${image}`);
  await page.reload({ waitUntil: 'networkidle' }); assert.match(await summary().innerText(), /共 22 个案例/);
  console.log('PASS: case selection, current-page all/partial selection, single/bulk confirmation, filters, pagination, save/reload, stable IDs.');
} catch (error) { failure = error; } finally {
  try {
    assert.equal(digest(await readFile(source)), owned, 'Content changed outside this test; restore skipped');
    await writeFile(source, original); await writeFile(summaries, originalSummaries);
    assert.equal(digest(await readFile(source)), digest(original));
  } catch (error) { failure ||= error; }
  if (browser) await browser.close();
  if (server) await new Promise((resolve) => server.close(resolve));
}
if (failure) throw failure;
