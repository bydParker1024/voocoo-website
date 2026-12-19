import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { open, stat, readFile } from 'node:fs/promises';
import { openSync, closeSync, writeSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(process.env.WEIKA_PREVIEW_ROOT || '');
const port = Number(process.env.WEIKA_WEB_PORT);
if (!process.env.WEIKA_PREVIEW_ROOT || !Number.isInteger(port) || port < 3100 || port > 3199) throw Error('预览目录或端口无效');
await stat(path.join(root, 'index.html'));
if (process.argv.includes('--launch')) {
  const out = openSync(process.env.WEIKA_PREVIEW_STDOUT, 'a');
  const err = openSync(process.env.WEIKA_PREVIEW_STDERR, 'a');
  try {
    const child = spawn(process.execPath, [import.meta.filename, '--serve'], {
      cwd: path.resolve(import.meta.dirname, '..'), env: process.env,
      detached: true, windowsHide: true, stdio: ['ignore', out, err],
    });
    if (!child.pid) throw Error('无法启动预览进程');
    child.unref();
    writeSync(1, String(child.pid));
  } finally { closeSync(out); closeSync(err); }
  process.exit(0);
}
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
createServer(async (request, response) => {
  try {
    if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405); response.end(); return; }
    const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    if (pathname.includes('\\') || pathname.includes('\0')) { response.writeHead(400); response.end(); return; }
    let file = path.resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + path.sep)) { response.writeHead(403); response.end(); return; }
    let info = await stat(file).catch(() => null);
    if (info?.isDirectory()) { file = path.join(file, 'index.html'); info = await stat(file).catch(() => null); }
    if (!info?.isFile()) { file = path.join(root, '404.html'); info = await stat(file).catch(() => null); response.statusCode = 404; }
    if (!info?.isFile()) { response.writeHead(404); response.end(); return; }
    response.setHeader('Content-Type', mime[path.extname(file).toLowerCase()] || 'application/octet-stream');
    response.setHeader('Cache-Control', 'no-store');
    const { WEIKA_PREVIEW_CONTENT: source, WEIKA_PREVIEW_HASH: expected } = process.env;
    if (source && expected && file.endsWith('.html')) {
      const current = await readFile(source).then(bytes => createHash('sha256').update(bytes).digest('hex')).catch(() => null);
      if (current !== expected) {
        // Keep the health probe available so the manager can restart this process.
        response.setHeader('X-Weika-Preview', 'stale');
        response.end('<!doctype html><meta charset="utf-8"><title>预览待更新</title><h2>网站内容已变化，当前预览尚未同步。</h2><p>请等待编辑器更新完成后刷新。如果仍显示此提示，请在管理器点击「预览网站」。</p>');
        return;
      }
    }
    response.setHeader('Content-Length', info.size);
    if (request.method === 'HEAD') { response.end(); return; }
    const handle = await open(file, 'r');
    const stream = handle.createReadStream({ autoClose: true });
    stream.on('error', () => response.destroy());
    stream.pipe(response);
  } catch (error) {
    response.writeHead(400); response.end();
    console.error(error);
  }
}).listen(port, '127.0.0.1');
