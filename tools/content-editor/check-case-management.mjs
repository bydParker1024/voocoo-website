import assert from 'node:assert/strict';
import { copyFile, mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = resolve(import.meta.dirname, '../..');
const formalSource = resolve(root, 'content/site-data.ts');
const formalSummaries = resolve(root, 'content/case-summaries.ts');
const contamination = /QA Case|QA Model|qa-case-/;
const formalFiles = [formalSource, formalSummaries];

async function assertFormalDataIsClean() {
  for (const file of formalFiles)
    assert.equal(contamination.test(await readFile(file, 'utf8')), false, `Formal content is contaminated: ${file}`);
}

async function createFixture() {
  const fixture = await mkdtemp(resolve(tmpdir(), 'weika-case-management-'));
  await mkdir(resolve(fixture, 'content'), { recursive: true });
  await copyFile(formalSource, resolve(fixture, 'content/site-data.ts'));
  await copyFile(formalSummaries, resolve(fixture, 'content/case-summaries.ts'));
  await copyFile(resolve(root, 'content/types.ts'), resolve(fixture, 'content/types.ts'));
  await mkdir(resolve(fixture, 'public'), { recursive: true });
  await copyFile(resolve(root, 'public/favicon.png'), resolve(fixture, 'public/favicon.png'));
  return fixture;
}

async function copyFixtureAssets(fixture, value) {
  const assets = new Set(JSON.stringify(value).match(/\/assets\/[a-zA-Z0-9_./-]+/g) || []);
  for (const asset of assets) {
    const target = resolve(fixture, `public${asset}`);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(resolve(root, `public${asset}`), target);
  }
}

await assertFormalDataIsClean();
const fixture = await createFixture();
const fixtureSource = resolve(fixture, 'content/site-data.ts');
assert.notEqual(fixtureSource, formalSource, 'Tests must never target formal content');
assert.ok(fixtureSource.startsWith(fixture), 'Test target must be inside the temporary fixture');

let browser, server, failure;
const previousProject = process.env.CONTENT_EDITOR_PROJECT;
try {
  process.env.CONTENT_EDITOR_PROJECT = fixture;
  const { startEditor } = await import(`${pathToFileURL(resolve(root, 'tools/content-editor/server.mjs')).href}?fixture=${Date.now()}`);
  server = await startEditor(0);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const initial = await (await fetch(`${origin}/api/content`)).json();
  const post = async (data, revision) => {
    const response = await fetch(`${origin}/api/save`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Editor-Token': initial.token }, body: JSON.stringify({ data, revision }) });
    const result = await response.json();
    assert.ok(response.ok, result.error);
    return result;
  };
  const data = structuredClone(initial.data);
  const prototype = data.cases[0];
  assert.ok(prototype, 'Need one fixture case');
  await copyFixtureAssets(fixture, data);
  const product = data.products[0], brand = data.carBrands[0];
  data.cases = Array.from({ length: 30 }, (_, index) => ({
    ...structuredClone(prototype), id: `qa-case-${index + 1}`, title: `QA Case ${index + 1}`,
    productId: product.id, product: product.name, brandId: brand.id, model: `QA Model ${index + 1}`,
  }));
  await post(data, initial.revision);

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
  assert.equal(await rows().count(), 25);
  assert.equal(await batch().isDisabled(), true);
  await selected().first().check();
  assert.equal(await headerCheckbox().evaluate((node) => node.indeterminate && !node.checked), true);
  await headerCheckbox().check();
  assert.equal(await selected().count(), 25);
  await headerCheckbox().uncheck();
  assert.equal(await selected().evaluateAll((items) => items.every((item) => !item.checked)), true);

  await page.getByRole('button', { name: '下一页', exact: true }).click();
  assert.equal(await rows().count(), 5);
  await headerCheckbox().check();
  dialogs = [];
  await batch().click();
  assert.deepEqual(dialogs, ['确定永久删除已选择的 5 个案例吗？\n此操作不可撤销。']);
  assert.match(await summary().innerText(), /共 25 个案例，匹配 25 个/);
  assert.match(await page.locator('.case-manager-pagination').innerText(), /第 1 \/ 1 页/);

  const search = page.getByRole('searchbox', { name: '搜索案例' });
  await search.fill('QA Case');
  await selected().nth(0).check();
  await selected().nth(1).check();
  dialogs = [];
  await batch().click();
  assert.deepEqual(dialogs, ['确定永久删除已选择的 2 个案例吗？\n此操作不可撤销。']);
  assert.equal(await search.inputValue(), 'QA Case');
  assert.match(await summary().innerText(), /共 23 个案例，匹配 23 个/);

  const productFilter = page.getByRole('combobox', { name: '全部产品' });
  const brandFilter = page.getByRole('combobox', { name: '全部品牌' });
  await productFilter.selectOption(product.id);
  await brandFilter.selectOption(brand.id);
  const beforeCancel = await rows().count();
  accept = false; dialogs = [];
  await page.getByRole('button', { name: '删除', exact: true }).first().click();
  assert.deepEqual(dialogs, ['确定删除案例「QA Case 3」吗？\n此操作不可撤销。']);
  assert.equal(await rows().count(), beforeCancel);
  accept = true; dialogs = [];
  await page.getByRole('button', { name: '删除', exact: true }).first().click();
  assert.deepEqual(dialogs, ['确定删除案例「QA Case 3」吗？\n此操作不可撤销。']);
  assert.equal(await productFilter.inputValue(), product.id);
  assert.equal(await brandFilter.inputValue(), brand.id);
  assert.match(await summary().innerText(), /共 22 个案例，匹配 22 个/);

  await page.locator('#save').click();
  await page.locator('#message').filter({ hasText: '保存成功' }).waitFor();
  const saved = await (await fetch(`${origin}/api/content`)).json();
  assert.equal(saved.data.cases.length, 22);
  assert.equal(saved.data.cases.every((item) => /^qa-case-\d+$/.test(item.id)), true);
  await page.reload({ waitUntil: 'networkidle' });
  assert.match(await summary().innerText(), /共 22 个案例/);
  console.log('PASS: isolated case selection, confirmations, filters, pagination, save/reload, and stable IDs.');
} catch (error) {
  failure = error;
} finally {
  if (browser) await browser.close();
  if (server) await new Promise((done) => server.close(done));
  if (previousProject === undefined) delete process.env.CONTENT_EDITOR_PROJECT;
  else process.env.CONTENT_EDITOR_PROJECT = previousProject;
  await rm(fixture, { recursive: true, force: true });
  try { await assertFormalDataIsClean(); } catch (error) { failure ||= error; }
}
if (failure) throw failure;
