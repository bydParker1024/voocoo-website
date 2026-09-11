// Focused video QA: existing local editor/dev server, or independently served Release.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const project = path.resolve(import.meta.dirname, '..');
const mode = process.argv[2] || 'dev';
const browser = await chromium.launch({ channel: process.env.QA_BROWSER || 'msedge', headless: true });
const page = await browser.newPage();
await page.addInitScript(() => localStorage.setItem('weika-cookie','accepted'));
const errors = [], results = [];
page.on('pageerror', e => errors.push(e.message));
let server;
async function checkSite(origin, sizes = [[1440,900]]) {
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    const requests = [];
    const record = req => { if (/\.(mp4|webm)(?:\?|$)/.test(req.url())) requests.push(req.url()); };
    page.on('request', record);
    await page.goto(origin, { waitUntil: 'networkidle' });
    const section = page.locator('.home-brand-video');
    await section.scrollIntoViewIfNeeded();
    const poster = section.locator('img');
    await poster.evaluate(img => img.decode());
    assert.equal(await section.locator('video').count(), 0);
    assert.equal(requests.length, 0, 'Video requested before click');
    await section.locator('button').click();
    const video = section.locator('video');
    await page.waitForFunction(() => { const v = document.querySelector('.home-brand-video video'); return v && v.currentTime > .1 && !v.paused; });
    const state = await video.evaluate(async v => {
      v.pause(); const paused = v.paused;
      v.currentTime = Math.min(3, v.duration / 2);
      await new Promise(resolve => v.addEventListener('seeked', resolve, {once:true}));
      v.volume = .4;
      const box = v.getBoundingClientRect(), section = v.parentElement.getBoundingClientRect();
      return { paused, time:v.currentTime, duration:v.duration, volume:v.volume, controls:v.controls, preload:v.preload, src:v.currentSrc, poster:v.poster, fit:getComputedStyle(v).objectFit, width:box.width, sectionWidth:section.width, left:section.left, height:box.height, overflow:document.documentElement.scrollWidth > innerWidth, nextTop:v.parentElement.nextElementSibling.getBoundingClientRect().top, bottom:section.bottom, videoWidth:v.videoWidth, videoHeight:v.videoHeight };
    });
    assert(state.paused && state.time > 0 && state.controls && state.volume === .4);
    assert.equal(state.preload, 'none'); assert.equal(state.fit, 'contain');
    assert.equal(state.width,width); assert.equal(state.sectionWidth,width); assert.equal(state.left,0);
    assert(!state.overflow); assert(state.nextTop >= state.bottom - 1);
    assert(state.videoWidth > 0 && state.videoHeight > 0);
    assert(!/file:|blob:|[A-Za-z]:\\/.test(state.src));
    const response = await fetch(state.src, { headers: { Range:'bytes=0-31' } });
    assert([200,206].includes(response.status)); assert.match(response.headers.get('content-type'), /video\/(mp4|webm)/);
    await response.body.cancel();
    if (width === 1440) {
      await video.evaluate(v => v.requestFullscreen());
      assert(await page.evaluate(() => !!document.fullscreenElement));
      await page.evaluate(() => document.exitFullscreen());
      await video.evaluate(async v => { v.currentTime = v.duration - .2; await v.play(); });
      await page.waitForFunction(() => document.querySelector('.home-brand-video video').ended);
      await video.evaluate(v => v.play());
      await page.waitForFunction(() => { const v = document.querySelector('.home-brand-video video'); return !v.paused && !v.ended; });
      await video.evaluate(v => v.pause());
    }
    if ([1440,390].includes(width)) {
      await section.evaluate(s=>s.scrollIntoView({block:'center'}));
      await section.screenshot({path:path.join(project,`checks/video-${mode}-${width}.png`)});
    }
    results.push({width,height,...state});
    page.off('request',record);
  }
}
try {
  if (mode === 'editor') {
    const origin = 'http://127.0.0.1:4310';
    const initial = await (await fetch(origin+'/api/content')).json();
    const uploaded = [];
    async function post(route,body) {
      const r = await fetch(origin+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Editor-Token':initial.token},body:JSON.stringify(body)});
      const data = await r.json(); assert.equal(r.status,200,JSON.stringify(data)); return data;
    }
    const editor = await browser.newPage(); editor.on('dialog',d=>d.accept());
    const save = async () => { await editor.locator('#save').click(); await editor.locator('#message').filter({hasText:'保存成功'}).waitFor(); };
    try {
      await editor.goto(origin); await editor.getByRole('button',{name:'宣传视频',exact:true}).click();
      await editor.locator('[data-path="home.video.enabled"]').uncheck();
      await editor.locator('[data-video-path="home.video.src"]').setInputFiles(path.join(project,'public',initial.data.home.video.src));
      await editor.locator('#message').filter({hasText:'视频已上传'}).waitFor();
      assert(await editor.locator('[data-path="home.video.enabled"]').isChecked());
      await editor.locator('[data-image-path="home.video.poster"]').setInputFiles(path.join(project,'public',initial.data.home.video.poster));
      await editor.locator('#message').filter({hasText:'图片已上传'}).waitFor();
      await save();
      const saved = await (await fetch(origin+'/api/content')).json();
      uploaded.push(saved.data.home.video.src,saved.data.home.video.poster);
      assert(saved.data.home.video.enabled); assert.notEqual(uploaded[0],initial.data.home.video.src);
      await editor.reload(); await editor.getByRole('button',{name:'宣传视频',exact:true}).click();
      await editor.locator('video').evaluate(v=>v.play());
      await editor.waitForFunction(()=>document.querySelector('video').currentTime > .1);
      await editor.getByRole('button',{name:'删除视频资源',exact:true}).click();
      await editor.locator('#message').filter({hasText:'仍被'}).waitFor();
      await checkSite('http://localhost:3000/');
      assert.equal(new URL(results.at(-1).src).pathname,uploaded[0]);
      assert.equal(new URL(results.at(-1).poster).pathname,uploaded[1]);
      await editor.locator('.field').filter({has:editor.locator('[data-image-path="home.video.poster"]')}).getByRole('button',{name:'清空图片字段',exact:true}).click();
      await editor.getByRole('button',{name:'删除视频',exact:true}).click(); await save();
      assert.equal((await fetch(origin+uploaded[0])).status,200,'Clear must preserve file');
      await editor.getByRole('button',{name:'删除视频资源',exact:true}).click();
      await editor.getByText('已上传图片 / 视频资源',{exact:true}).waitFor();
      await editor.locator('fieldset .actions').filter({hasText:uploaded[0]}).getByRole('button',{name:'删除资源',exact:true}).click();
      await editor.locator('#message').filter({hasText:'资源已移入'}).waitFor();
      assert.notEqual((await fetch(origin+uploaded[0])).status,200);
      await post('delete',{path:uploaded[1]});
      assert.notEqual((await fetch(origin+uploaded[1])).status,200);
    } finally {
      const current = await (await fetch(origin+'/api/content')).json();
      await post('save',{data:initial.data,revision:current.revision});
      for (const asset of uploaded) if ((await fetch(origin+asset)).ok) await post('delete',{path:asset});
      await editor.close();
    }
  } else {
    let origin = 'http://localhost:3000/';
    if (mode === 'release') {
      const root = path.resolve(project,'../weika-website-release');
      const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp4':'video/mp4','.webm':'video/webm','.rsc':'text/x-component'};
      server = createServer(async(req,res)=>{
        try {
          const file = path.resolve(root,'.'+(new URL(req.url,'http://qa.invalid').pathname === '/' ? '/index.html' : decodeURIComponent(new URL(req.url,'http://qa.invalid').pathname)));
          assert(file.startsWith(root+path.sep)); const body = await readFile(file);
          const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
          const headers = {'Content-Type':types[path.extname(file)] || 'application/octet-stream','Accept-Ranges':'bytes'};
          if (range) { const start=+range[1],end=Math.min(range[2] ? +range[2] : body.length-1,body.length-1); res.writeHead(206,{...headers,'Content-Range':`bytes ${start}-${end}/${body.length}`,'Content-Length':end-start+1}).end(body.subarray(start,end+1)); }
          else res.writeHead(200,{...headers,'Content-Length':body.length}).end(body);
        } catch {res.writeHead(404).end();}
      });
      await new Promise(r=>server.listen(0,'127.0.0.1',r)); origin=`http://127.0.0.1:${server.address().port}/`;
    }
    await checkSite(origin, [[1920,1080],[1680,1050],[1440,900],[1366,768],[1280,720],[375,667],[390,844],[393,873],[430,932]]);
  }
  assert.deepEqual(errors,[]);
  await writeFile(path.join(project,`checks/video-${mode}-results.json`),JSON.stringify({results,errors},null,2));
  console.log(`PASS ${mode}: ${results.length} viewport/playback checks, no page errors`);
} finally { await browser.close(); if(server) await new Promise(r=>server.close(r)); }
