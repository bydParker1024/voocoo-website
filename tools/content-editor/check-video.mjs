import { createRequire } from 'node:module';
import { writeFile, rm, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { project } from './adapter.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const editorOrigin = 'http://127.0.0.1:4310';
const initial = await (await fetch(editorOrigin + '/api/content')).json();
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const maker = await browser.newPage();
const editor = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const site = await browser.newPage();
const results = [], errors = [];
let testFile = '', videoPath = '', baselineRestored = false;
const run = promisify(execFile);
for (const page of [editor, site]) {
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
}
editor.on('dialog', dialog => dialog.accept());
async function content() { return (await fetch(editorOrigin + '/api/content')).json(); }
async function post(route, body) {
  const response = await fetch(editorOrigin + '/api/' + route, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Editor-Token': initial.token }, body: JSON.stringify(body) });
  const result = await response.json();
  assert.equal(response.status, 200, JSON.stringify(result));
  return result;
}
async function save() { await editor.locator('#save').click(); await editor.locator('#message').filter({ hasText: '保存成功' }).waitFor(); }
async function releaseWithVideo(file) {
  await run(process.platform === 'win32' ? 'cmd.exe' : 'npm', process.platform === 'win32' ? ['/c', 'npm.cmd', 'run', 'build'] : ['run', 'build'], { cwd: project });
  await run(process.execPath, ['scripts/package-release.mjs'], { cwd: project });
  const root = path.join(project, '..', 'weika-website-release');
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://local').pathname);
      const target = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!target.startsWith(root + path.sep)) throw Error('outside');
      res.writeHead(200, { 'Content-Type': path.extname(target) === '.mp4' ? 'video/mp4' : path.extname(target) === '.webm' ? 'video/webm' : 'text/html; charset=utf-8' });
      res.end(await readFile(target));
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await fetch(origin + file)).status, 200, 'Release 视频资源不存在');
    const page = await browser.newPage();
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '验收宣传视频' }).click();
    const player = page.locator('video'); await player.waitFor();
    await player.evaluate(video => video.play());
    await page.waitForFunction(() => !document.querySelector('video')?.paused);
    await page.close();
  } finally { await new Promise(resolve => server.close(resolve)); }
}
let failure;
try {
  const video = await maker.evaluate(async () => {
    const canvas = document.createElement('canvas'); canvas.width = 32; canvas.height = 18;
    const context = canvas.getContext('2d'); context.fillStyle = '#ff6500'; context.fillRect(0, 0, 32, 18);
    const mime = MediaRecorder.isTypeSupported('video/mp4') ? 'video/mp4' : 'video/webm;codecs=vp8';
    const recorder = new MediaRecorder(canvas.captureStream(10), { mimeType: mime });
    const chunks = []; recorder.ondataavailable = event => chunks.push(event.data);
    const done = new Promise(resolve => recorder.onstop = resolve); recorder.start(); await new Promise(resolve => setTimeout(resolve, 300)); recorder.stop(); await done;
    const bytes = new Uint8Array(await new Blob(chunks, { type: mime }).arrayBuffer());
    return { mime, bytes: Array.from(bytes) };
  });
  const extension = video.mime.includes('mp4') ? 'mp4' : 'webm';
  console.log('Recorded video:', video.mime, extension, video.bytes.slice(0, 12));
  testFile = path.join(tmpdir(), `voocoo-editor-video-test-${Date.now()}.${extension}`);
  await writeFile(testFile, Buffer.from(video.bytes));
  await editor.goto(editorOrigin, { waitUntil: 'networkidle' });
  await editor.getByRole('button', { name: '宣传视频', exact: true }).click();
  await editor.locator('[data-path="home.video.title"]').fill('验收宣传视频');
  await editor.locator('[data-path="home.video.description"]').fill('视频说明\n第二段');
  await editor.locator('[data-path="home.video.enabled"]').check();
  await editor.locator('input[data-video-path="home.video.src"]').setInputFiles(testFile);
  await editor.waitForTimeout(1000);
  const uploadMessage = await editor.locator('#message').textContent();
  console.log('Video upload status:', uploadMessage);
  assert.match(uploadMessage || '', /视频已上传/);
  await editor.locator('input[data-image-path="home.video.poster"]').setInputFiles(path.join(project, 'public/assets/paint.jpg'));
  await editor.locator('#message').filter({ hasText: '图片已上传' }).waitFor();
  await save();
  const saved = await content(); videoPath = saved.data.home.video.src;
  assert.match(videoPath, new RegExp(`^/assets/videos/home-brand-video(?:-\\d+)?\\.${extension}$`));
  assert.equal(saved.data.home.video.enabled, true); assert.equal(saved.data.home.video.type, 'local');
  results.push(`编辑器上传 ${extension.toUpperCase()}、封面、标题、说明与启用状态后保存到 home.video`);
  await site.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' });
  await site.getByRole('button', { name: '验收宣传视频' }).click();
  const player = site.locator('video'); await player.waitFor();
  assert.equal(await player.getAttribute('preload'), 'metadata'); assert.equal(await player.getAttribute('autoplay'), null);
  await player.evaluate(video => video.play()); await site.waitForFunction(() => !document.querySelector('video')?.paused);
  results.push('首页点击后播放本地视频，播放器为 preload=metadata 且无 autoplay');
  await editor.bringToFront(); await editor.getByRole('button', { name: '删除视频', exact: true }).click(); await save();
  await site.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' }); await site.getByRole('button', { name: '验收宣传视频' }).click();
  assert.equal(await site.locator('video').count(), 0); await site.getByText('视频说明').waitFor();
  results.push('删除视频仅清空首页引用，首页正常降级为封面和说明');
  const before = await content(); const large = structuredClone(before.data); large.home.video.src = videoPath; large.home.video.enabled = true;
  await post('save', { data: large, revision: before.revision });
  await releaseWithVideo(videoPath);
  results.push('Release 包含视频文件，首页点击后可播放');
  assert.deepEqual(errors, []);
} catch (error) {
  failure = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  try {
    const current = await content();
    await post('save', { data: initial.data, revision: current.revision });
    baselineRestored = true;
    if (videoPath) {
      try { await post('delete', { path: videoPath }); } catch { /* Already removed or unavailable. */ }
    }
  } catch (restoreError) {
    failure ||= `恢复初始内容失败：${restoreError instanceof Error ? restoreError.message : String(restoreError)}`;
  }
  if (testFile) await rm(testFile, { force: true });
  await browser.close();
  console.log(JSON.stringify({ results, errors, failure, baselineRestored }));
}
console.log(results);
