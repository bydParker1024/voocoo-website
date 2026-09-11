import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { project } from './adapter.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const origin = 'http://127.0.0.1:4310';
const get = async () => (await fetch(origin + '/api/content')).json();
const initial = await get();
let expected = initial.revision;
const uploaded = [], results = [], errors = [];
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const editor = await browser.newPage({ viewport: { width:1440,height:1000 } });
const site = await browser.newPage();
editor.on('dialog',d=>d.accept());
for (const page of [editor,site]) { page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());}); }
async function post(route,body) { const response=await fetch(origin+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Editor-Token':initial.token},body:JSON.stringify(body)});const result=await response.json();assert.equal(response.status,200,JSON.stringify(result));return result; }
async function saveUI() { await editor.locator('#save').click();await editor.locator('#message').filter({hasText:'保存成功'}).waitFor();const current=await get();expected=current.revision;return current.data; }
try {
  await editor.goto(origin,{waitUntil:'networkidle'});
  for (const [label,field,route,selector,desktop] of [
    ['首页','home.heroSlides.0.mobileImage','/','.hero-photo',initial.data.home.heroSlides[0].desktopImage],
    ['产品','products.0.mobileImage','/products/','.detail-card > picture img',initial.data.products[0].image],
  ]) {
    await editor.getByRole('button',{name:label,exact:true}).click();
    const pair=editor.locator('.image-pair').first();
    assert.equal(await pair.getByText('PC 图片（桌面端）',{exact:true}).count(),1);
    assert.equal(await pair.getByText('手机端图片（Mobile）',{exact:true}).count(),1);
    await editor.locator(`[data-image-path="${field}"]`).setInputFiles(path.join(project,'public/assets/window.png'));
    await editor.locator('#message').filter({hasText:'图片已上传'}).waitFor();
    const saved=await saveUI();
    const mobile=label==='首页'?saved.home.heroSlides[0].mobileImage:saved.products[0].mobileImage;
    uploaded.push(mobile);
    await site.setViewportSize({width:390,height:844});await site.goto('http://127.0.0.1:3000'+route,{waitUntil:'networkidle'});
    assert((await site.locator(selector).first().evaluate(n=>n.currentSrc)).endsWith(mobile));
    await site.setViewportSize({width:1440,height:1000});await site.reload({waitUntil:'networkidle'});
    assert((await site.locator(selector).first().evaluate(n=>n.currentSrc)).endsWith(desktop));
    await pair.getByRole('button',{name:'清空图片字段',exact:true}).nth(1).click();await saveUI();
    await site.setViewportSize({width:390,height:844});await site.reload({waitUntil:'networkidle'});
    assert((await site.locator(selector).first().evaluate(n=>n.currentSrc)).endsWith(desktop));
    results.push(`${label}: PC/手机端图片分组可见，手机图独立上传，390px 使用手机图，1440px 使用 PC 图，清空后回退 PC 图`);
  }
  assert.deepEqual(errors,[]);
} finally {
  const current=await get();assert.equal(current.revision,expected,'检测到其他窗口修改，请保留最新文件，不自动覆盖');
  const restored=await post('save',{data:initial.data,revision:expected});await post('save',{data:initial.data,revision:restored.revision});
  for(const asset of uploaded)await post('delete',{path:asset});
  await editor.reload({waitUntil:'networkidle'});await editor.getByRole('button',{name:'首页',exact:true}).click();await editor.screenshot({path:path.join(project,'checks/editor-home.png'),fullPage:false});
  await editor.getByRole('button',{name:'产品',exact:true}).click();await editor.screenshot({path:path.join(project,'checks/editor-product-images.png'),fullPage:false});
  await browser.close();await writeFile(path.join(project,'checks/editor-mobile-images-results.json'),JSON.stringify({results,errors,baselineRestored:true},null,2));
}
console.log(results);
