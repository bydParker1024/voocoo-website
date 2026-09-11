import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { project } from './adapter.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const origin = 'http://127.0.0.1:4310';
const initial = await (await fetch(origin + '/api/content')).json();
const results = [];
async function post(route, body) {
  const r = await fetch(origin + '/api/' + route, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Editor-Token': initial.token,
    },
    body: JSON.stringify(body),
  });
  const result = await r.json();
  assert.equal(r.status, 200, JSON.stringify(result));
  return result;
}
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on('dialog', (dialog) => dialog.accept());
try {
  const data = structuredClone(initial.data);
  data.products[0].features = ['验收卖点一', '验收卖点二'];
  data.products[0].specs = [{ name: '验收参数', value: '客户确认值' }];
  data.products[0].detailContent = '段落一\n段落二';
  data.products[0].detailImages = ['/assets/paint.jpg'];
  data.cases[0].gallery = ['/assets/paint.jpg', '/assets/window.png'];
  data.brand.sections = [
    {
      id: 'qa-section',
      eyebrow: '',
      title: '验收品牌段落',
      text: '第一段\n第二段',
      image: '/assets/paint.jpg',
      layout: 'right',
      status: 'placeholder',
    },
  ];
  data.stores = [
    {
      id: 'qa-store-1',
      province: '',
      city: '',
      name: '',
      address: '',
      phone: '',
      businessHours: '',
      latitude: 30,
      longitude: 120,
      image: '/assets/paint.jpg',
      status: 'placeholder',
    },
  ];
  for (const key of Object.keys(data.seo)) {
    data.seo[key].title = `验收 SEO ${key}`;
    data.seo[key].description = `验收 description ${key}`;
    data.seo[key].ogImage = '/assets/paint.jpg';
  }
  let saved = await post('save', { data, revision: initial.revision });
  data.stores.push({
    ...data.stores[0],
    id: 'qa-store-2',
    latitude: null,
    longitude: null,
    image: null,
  });
  saved = await post('save', { data, revision: saved.revision });
  results.push('已填写门店后再新增空经纬度/图片的门店可保存');
  for (const [route, key] of [
    ['/', 'home'],
    ['/products/', 'products'],
    ['/cases/', 'cases'],
    ['/stores/', 'stores'],
    ['/brand/', 'brand'],
    ['/contact/', 'contact'],
  ]) {
    await page.goto('http://127.0.0.1:3000' + route, {
      waitUntil: 'networkidle',
    });
    assert.equal(await page.title(), `验收 SEO ${key}`);
    assert.equal(
      await page.locator('meta[name=description]').getAttribute('content'),
      `验收 description ${key}`,
    );
    assert.match(
      await page.locator('meta[property="og:image"]').getAttribute('content'),
      /\/assets\/paint.jpg$/,
    );
    if (key === 'products') {
      await page.getByText('验收卖点一', { exact: true }).waitFor();
      await page.getByText('客户确认值', { exact: true }).waitFor();
      assert.equal(
        await page
          .getByText('段落一\n段落二', { exact: true })
          .evaluate((n) => getComputedStyle(n).whiteSpace),
        'pre-line',
      );
    }
    if (key === 'brand')
      await page.getByRole('heading', { name: '验收品牌段落' }).waitFor();
  }
  results.push(
    '六个页面 SEO Title/Description/OG Image、产品卖点参数详情、多段正文和品牌 Section 生效',
  );
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '首页', exact: true }).click();
  const before = await page
    .locator('[data-path="home.heroSlides.1.id"]')
    .inputValue();
  await page.getByRole('button', { name: '下移', exact: true }).first().click();
  assert.equal(
    await page.locator('[data-path="home.heroSlides.0.id"]').inputValue(),
    before,
  );
  await page.locator('#cancel').click();
  await page.getByRole('button', { name: '产品', exact: true }).click();
  await page
    .getByRole('button', { name: '新增产品卖点', exact: true })
    .first()
    .click();
  const features = page
    .getByRole('group', { name: '产品卖点', exact: true })
    .first();
  assert.equal(await features.locator('input').count(), 3);
  await page.locator('#cancel').click();
  results.push('Banner 上下排序与产品嵌套列表添加/取消');
  await page.getByRole('button', { name: 'SEO', exact: true }).click();
  await page
    .locator('[data-path="seo.home.title"]')
    .fill('保存失败时保留的输入');
  await page.route('**/api/save', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: '模拟磁盘失败' }),
    }),
  );
  await page.locator('#save').click();
  await page.locator('#state').filter({ hasText: '保存失败' }).waitFor();
  assert.equal(
    await page.locator('[data-path="seo.home.title"]').inputValue(),
    '保存失败时保留的输入',
  );
  await page.unroute('**/api/save');
  await page.locator('#cancel').click();
  results.push('浏览器保存失败状态和输入保留（该用例有预期 HTTP 503）');
  await page.locator('#restore').click();
  await page.locator('#message').filter({ hasText: '恢复成功' }).waitFor();
  assert.equal(
    (await (await fetch(origin + '/api/content')).json()).data.stores.length,
    1,
  );
  results.push('恢复最近保存前版本成功');
} finally {
  const latest = await (await fetch(origin + '/api/content')).json();
  const restored = await post('save', {
    data: initial.data,
    revision: latest.revision,
  });
  await post('save', { data: initial.data, revision: restored.revision });
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '网站内容状态', exact: true }).click();
  await page.screenshot({
    path: path.join(project, 'checks/editor-dashboard.png'),
    fullPage: true,
  });
  await page.getByRole('button', { name: '首页', exact: true }).click();
  await page.screenshot({
    path: path.join(project, 'checks/editor-home.png'),
    fullPage: false,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({
    path: path.join(project, 'checks/editor-mobile.png'),
    fullPage: false,
  });
  await browser.close();
  await writeFile(
    path.join(project, 'checks/editor-extra-results.json'),
    JSON.stringify({ results, baselineRestored: true }, null, 2),
  );
}
console.log(results);
