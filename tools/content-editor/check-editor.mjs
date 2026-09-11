import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { read, save, source, project } from './adapter.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const origin = 'http://127.0.0.1:4310';
const initial = await (await fetch(origin + '/api/content')).json();
const uploaded = [];
const results = [];
async function api(route, body) {
  const r = await fetch(origin + '/api/' + route, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Editor-Token': initial.token,
    },
    body: JSON.stringify(body),
  });
  return { status: r.status, ...(await r.json()) };
}
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
});
const editor = await context.newPage(),
  website = await context.newPage();
const errors = [],
  failures = [];
editor.on('pageerror', (e) => errors.push(e.message));
website.on('pageerror', (e) => errors.push(e.message));
for (const page of [editor, website]) {
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('/api/'))
      failures.push(`${r.status()} ${r.url()}`);
  });
}
editor.on('dialog', (d) => d.accept());
const field = (p) => editor.locator(`[data-path="${p}"]`);
async function saveUI() {
  await editor.locator('#save').click();
  await editor.locator('#message').filter({ hasText: '保存成功' }).waitFor();
}
async function reloadSite(route = '/') {
  await website.goto('http://127.0.0.1:3000' + route, {
    waitUntil: 'networkidle',
  });
}
async function uploadAt(index) {
  await editor
    .locator('input[type=file]')
    .nth(index)
    .setInputFiles(path.join(project, 'public/assets/paint.jpg'));
  await editor.locator('#message').filter({ hasText: '图片已上传' }).waitFor();
}
try {
  await editor.goto(origin, { waitUntil: 'networkidle' });
  await editor.getByRole('button', { name: '首页', exact: true }).click();
  const title = '验收中文 English 123 <script>alert("x")</script> \' & >';
  await field('home.heroSlides.0.title').fill(title);
  await saveUI();
  await reloadSite();
  assert.equal(
    await website.locator('h1').textContent(),
    title + initial.data.home.heroSlides[0].highlight,
  );
  results.push(
    '1/9: Hero 文案、中文英文数字特殊字符保存并真实渲染，无 HTML 执行',
  );
  await uploadAt(0);
  await saveUI();
  let current = await (await fetch(origin + '/api/content')).json();
  uploaded.push(current.data.home.heroSlides[0].desktopImage);
  await reloadSite();
  assert(
    (
      await website.locator('.hero-photo').first().getAttribute('src')
    ).startsWith('/assets/content/'),
  );
  results.push('2/10: Hero 图片选择、复制、安全路径保存与网站显示');
  await editor.locator('#message').evaluate((n) => (n.textContent = ''));
  await uploadAt(1);
  await saveUI();
  current = await (await fetch(origin + '/api/content')).json();
  uploaded.push(current.data.home.heroSlides[0].mobileImage);
  await website.setViewportSize({ width: 390, height: 844 });
  await reloadSite();
  assert(
    (
      await website
        .locator('.hero-photo')
        .first()
        .evaluate((n) => n.currentSrc)
    ).endsWith(current.data.home.heroSlides[0].mobileImage),
  );
  await editor
    .getByRole('button', { name: '清空图片字段', exact: true })
    .nth(1)
    .click();
  await saveUI();
  await reloadSite();
  assert(
    (
      await website
        .locator('.hero-photo')
        .first()
        .evaluate((n) => n.currentSrc)
    ).endsWith(current.data.home.heroSlides[0].desktopImage),
  );
  results.push('3: Mobile Hero 使用移动图，清空后回退 PC 图');
  await editor.getByRole('button', { name: '产品', exact: true }).click();
  await editor.getByRole('button', { name: '新增产品', exact: true }).click();
  const p = initial.data.products.length;
  await field(`products.${p}.name`).fill('QA 临时产品');
  await field(`products.${p}.description`).fill('第一段\n第二段');
  await editor
    .locator('input[type=file]')
    .nth(p * 2)
    .setInputFiles(path.join(project, 'public/assets/paint.jpg'));
  await editor.locator('#message').filter({ hasText: '图片已上传' }).waitFor();
  await saveUI();
  current = await (await fetch(origin + '/api/content')).json();
  uploaded.push(current.data.products[p].image);
  await reloadSite('/products/');
  await website
    .getByRole('heading', { name: 'QA 临时产品', exact: true })
    .waitFor();
  results.push('4: UI 新增产品与图片保存后产品页出现');
  await field(`products.${p}.name`).fill('QA 修改产品');
  await saveUI();
  await reloadSite('/products/');
  await website
    .getByRole('heading', { name: 'QA 修改产品', exact: true })
    .waitFor();
  results.push('5: 产品修改并显示');
  await editor.getByRole('button', { name: '案例', exact: true }).click();
  await editor.getByRole('button', { name: '新增案例', exact: true }).click();
  await field(`cases.${initial.data.cases.length}.title`).fill('QA 临时案例');
  await saveUI();
  await reloadSite('/cases/');
  await website
    .getByRole('heading', { name: 'QA 临时案例', exact: true })
    .waitFor();
  results.push('6: 案例新增、空字段 WARN 保存');
  await editor.getByRole('button', { name: '门店', exact: true }).click();
  await editor.getByRole('button', { name: '新增门店', exact: true }).click();
  await field('stores.0.name').fill('QA 临时门店');
  await field('stores.0.address').fill('QA 测试地址');
  await field('stores.0.province').fill('测试省份');
  await field('stores.0.city').fill('测试城市');
  await saveUI();
  await reloadSite('/stores/');
  await website
    .getByRole('heading', { name: 'QA 临时门店', exact: true })
    .waitFor();
  await website.locator('select').first().selectOption('测试省份');
  assert.equal(
    await website
      .getByRole('heading', { name: 'QA 临时门店', exact: true })
      .count(),
    1,
  );
  results.push('7: 新增门店和省市筛选');
  await editor.getByRole('button', { name: 'SEO', exact: true }).click();
  await field('seo.home.title').fill('QA SEO 唯卡');
  await saveUI();
  await reloadSite();
  assert.equal(await website.title(), 'QA SEO 唯卡');
  results.push('8: 首页 head Title 更新');
  const deletion = await api('delete', { path: uploaded[0] });
  assert.equal(deletion.status, 400);
  assert.match(deletion.error, /仍被/);
  results.push('11: 已引用图片删除被阻止');
  await field('seo.home.title').fill('不应保存');
  await editor.locator('#cancel').click();
  assert.equal(await field('seo.home.title').inputValue(), 'QA SEO 唯卡');
  results.push('12: 取消恢复上次保存');
  const before = await read();
  await assert.rejects(
    save(before.data, before.revision, {
      beforeRename: () => {
        throw Error('injected write failure');
      },
    }),
    /injected/,
  );
  assert.equal(await readFile(source, 'utf8'), before.text);
  results.push('13: 临时文件完成后模拟故障，原文件逐字节不变');
  const invalid = structuredClone(before.data);
  invalid.home.heroSlides[0].desktopImage = '../secret.png';
  assert.equal(
    (await api('save', { data: invalid, revision: before.revision })).status,
    400,
  );
  assert.equal(
    (await api('save', { data: before.data, revision: 'stale' })).status,
    400,
  );
  assert.equal(
    (
      await fetch(origin + '/api/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://evil.invalid',
        },
        body: '{}',
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await api('upload', {
        name: 'bad',
        extension: 'png',
        bytes: Buffer.from('<script/>').toString('base64'),
      })
    ).status,
    400,
  );
  results.push('安全: 非法路径、跨站、冲突保存、伪装图片均拒绝');
  assert.deepEqual(errors, [], '浏览器 Console');
  assert.deepEqual(failures, [], '资源失败');
} finally {
  const latest = await (await fetch(origin + '/api/content')).json();
  const restored = await api('save', {
    data: initial.data,
    revision: latest.revision,
  });
  assert.equal(restored.status, 200, '恢复正式基线');
  assert.equal(
    (await api('save', { data: initial.data, revision: restored.revision }))
      .status,
    200,
    '最近备份同样保留正式基线',
  );
  for (const url of uploaded)
    assert.equal((await api('delete', { path: url })).status, 200);
  await browser.close();
  await mkdir(path.join(project, 'checks'), { recursive: true });
  await writeFile(
    path.join(project, 'checks/editor-results.json'),
    JSON.stringify(
      { results, errors, failures, baselineRestored: true },
      null,
      2,
    ),
  );
}
console.log(JSON.stringify({ results, errors, failures }, null, 2));
