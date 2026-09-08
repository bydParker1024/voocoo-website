import { createRequire } from 'node:module';
import { readFile, writeFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { Readable } from 'node:stream';
import path from 'node:path';
import assert from 'node:assert/strict';
import { startEditor } from './server.mjs';
import { project } from './adapter.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
const server = await startEditor(0), origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel:'msedge',headless:true });
const page = await browser.newPage(); page.on('dialog',d=>d.accept());
const current = async () => (await fetch(origin+'/api/content')).json();
const initial = await current(), uploads = [], results = [];
const source = await readFile(path.join(project,'public',initial.data.home.video.src));
const originalSize = (await stat(path.join(project,'public',initial.data.home.video.src))).size;
const fixture = path.join(tmpdir(),`voocoo-upload-limit-${process.pid}.mp4`);
const input = () => page.locator('[data-video-path="home.video.src"]');
async function post(route,body) {
  return fetch(origin+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Editor-Token':initial.token},body:JSON.stringify(body)});
}
async function open() { await page.goto(origin); await page.getByRole('button',{name:'宣传视频',exact:true}).click(); }
async function save() { await page.locator('#save').click(); await page.locator('#message').filter({hasText:'保存成功'}).waitFor(); }
async function choose(buffer=source,name='test.mp4',mimeType='video/mp4') {
  if(buffer.length >= 50_000_000) { await writeFile(fixture,buffer); await input().setInputFiles(fixture); }
  else await input().setInputFiles({name,mimeType,buffer});
}
async function failure(pattern,action,expectedRequests=0) {
  const before = (await current()).data.home.video;
  const preview = await page.locator('.video-preview').getAttribute('src');
  let requests=0; const count=r=>{if(r.url().endsWith('/api/upload-video')) requests++;};
  page.on('request',count);
  await action(); await page.locator('.video-error[open]').waitFor();
  assert.match(await page.locator('.video-error').innerText(),pattern);
  await page.locator('.video-error').getByRole('button',{name:'确定'}).click();
  assert.deepEqual((await current()).data.home.video,before);
  assert.equal(await page.locator('.video-preview').getAttribute('src'),preview);
  assert(await page.locator('#save').isDisabled());
  assert.equal(requests,expectedRequests); page.off('request',count);
}
try {
  await open();
  assert.match(await page.locator('#content').innerText(),/50MB.*MP4.*WebM/);
  for(const [label,buffer] of [['A ~10MB',source],['B exactly 50MB',(()=>{const b=Buffer.alloc(50*1024*1024);source.copy(b);b.writeUInt32BE(b.length-source.length,source.length);b.write('free',source.length+4);return b;})()]]) {
    await choose(buffer); await page.locator('#message').filter({hasText:'视频已上传'}).waitFor({timeout:60000});
    await save(); const saved=(await current()).data.home.video;
    uploads.push(saved.src); assert.equal((await stat(path.join(project,'public',saved.src))).size,buffer.length);
    await open(); assert.equal(await page.locator('.video-preview').getAttribute('src'),saved.src);
    results.push(label+' / save + refresh PASS');
  }
  await failure(/50 MB.*压缩/,()=>choose(Buffer.alloc(50*1024*1024+1))); results.push('C >50MB blocked before request; original retained PASS');
  await failure(/格式不支持.*MP4.*WebM/,()=>choose(source,'test.avi','video/x-msvideo')); results.push('D unsupported format PASS');
  for(const [label,route,pattern] of [
    ['save error',r=>r.fulfill({status:500,contentType:'application/json',body:JSON.stringify({error:'模拟磁盘写入失败'})}),/保存失败.*模拟磁盘写入失败/],
    ['network',r=>r.abort('failed'),/请求失败.*网络/],
    ['413',r=>r.fulfill({status:413,body:'Payload Too Large'}),/服务器允许.*50 MB/],
  ]) {
    await page.route('**/api/upload-video',route);
    await failure(pattern,()=>choose(),1); await page.unroute('**/api/upload-video'); results.push('E '+label+' / original retained PASS');
  }
  await page.evaluate(()=>{ window.FileReader=class {readAsDataURL(){this.onerror();}}; });
  await failure(/无法读取.*重新选择/,()=>choose()); await open(); results.push('read failure PASS');
  await failure(/无法正常播放.*H.264/,()=>choose(Buffer.from('not a decodable mp4'))); results.push('decode failure PASS');
  await page.locator('.video-preview').dispatchEvent('error'); await page.locator('.video-error[open]').waitFor();
  assert.match(await page.locator('.video-error').innerText(),/无法正常播放/); await page.locator('.video-error button').click();
  const tooLarge=Buffer.alloc(50*1024*1024+1); source.copy(tooLarge);
  const rejected=await post('upload-video',{name:'limit-test',extension:'mp4',bytes:tooLarge.toString('base64')});
  assert.equal(rejected.status,413); results.push('backend 50MB + 1 byte rejected PASS');
  const oversizedBody=JSON.stringify({bytes:tooLarge.toString('base64'),padding:' '.repeat(8192)});
  for(const body of [oversizedBody,Readable.from([oversizedBody])]) {
    const response=await fetch(origin+'/api/upload-video',{method:'POST',headers:{'Content-Type':'application/json','X-Editor-Token':initial.token},body,duplex:'half'});
    assert.equal(response.status,413);
  }
  results.push('request body limit: Content-Length and chunked PASS');
  assert.equal((await stat(path.join(project,'public',initial.data.home.video.src))).size,originalSize);
  results.push('F refresh persistence PASS');
} finally {
  const restored=await post('save',{data:initial.data,revision:(await current()).revision}); assert(restored.ok);
  for(const asset of uploads) assert((await post('delete',{path:asset})).ok);
  await browser.close(); await new Promise(r=>server.close(r));
  await rm(fixture,{force:true});
}
await writeFile(path.join(project,'checks/video-upload-limit-results.json'),JSON.stringify(results,null,2));
console.log(results.join('\n'));
