import { createServer } from 'node:http';
import {
  readFile,
  writeFile,
  mkdir,
  readdir,
  rename,
  stat,
  realpath,
} from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  project,
  read,
  save,
  parse,
  backups,
  assetFile,
  references,
} from './adapter.mjs';

const mime = {
  '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};
const editorVersion = '20260917-2';
export async function startEditor(port = 4310) {
  if (process.env.NODE_ENV === 'production') throw Error('内容编辑器仅限本地开发环境');
  const token = randomBytes(24).toString('hex');
  // ponytail: one local writer; a second write can retry after the current one.
  let mutationBusy = false;
  const server = createServer(async (req, res) => {
    let ownsMutation = false;
    const json = (value, code = 200) => {
      res.writeHead(code, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(JSON.stringify(code >= 400 ? { success: false, ...value } : { success: true, ...value }));
    };
    try {
      const host = `127.0.0.1:${server.address().port}`;
      if (
        ![host, `localhost:${server.address().port}`].includes(req.headers.host)
      )
        return json({ error: '仅允许本机访问' }, 403);
      if (
        req.headers.origin &&
        ![
          `http://${host}`,
          `http://localhost:${server.address().port}`,
        ].includes(req.headers.origin)
      )
        return json({ error: '拒绝跨站请求' }, 403);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: https:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      );
      const url = new URL(req.url, `http://${host}`);
      if (req.method === 'GET') {
        if (url.pathname === '/api/health') return json({ ok: true, version: editorVersion });
        if (url.pathname === '/api/content') {
          const current = await read();
          return json({
            data: current.data,
            revision: current.revision,
            token,
          });
        }
        if (url.pathname === '/api/preview') {
          try {
            const r = await fetch('http://127.0.0.1:3000/', {
              signal: AbortSignal.timeout(4000),
            });
            return json({ available: r.ok, url: 'http://127.0.0.1:3000/' });
          } catch {
            return json({ available: false });
          }
        }
        if (url.pathname === '/api/asset') {
          const target = await assetFile(url.searchParams.get('path') || '');
          const info = await stat(target);
          return json({
            size: info.size,
            references: references(
              (await read()).data,
              url.searchParams.get('path'),
            ),
          });
        }
        if (url.pathname === '/api/assets') {
          const current = await read();
          const entries = [];
          for (const [folder, pattern] of [['content', /^[a-z0-9.-]+$/], ['videos', /^[a-z0-9.-]+\.(mp4|webm)$/]]) {
            let names = [];
            try { names = await readdir(path.join(project, 'public/assets', folder)); } catch (error) { if (error.code !== 'ENOENT') throw error; }
            entries.push(...names.filter(name => pattern.test(name)).map(name => ({ folder, name })));
          }
          return json(
            await Promise.all(
              entries.map(async ({ folder, name }) => {
                  const url = `/assets/${folder}/${name}`;
                  return {
                    path: url,
                    size: (await stat(await assetFile(url))).size,
                    references: references(current.data, url),
                  };
                }),
            ),
          );
        }
        const file = url.pathname.startsWith('/assets/')
          ? await assetFile(url.pathname)
          : {
              '/': 'index.html',
              '/editor.js': 'editor.js',
              '/editor.css': 'editor.css',
              '/favicon.ico': path.join(project, 'public/favicon.svg'),
            }[url.pathname];
        if (!file) return json({ error: 'Not found' }, 404);
        const target = path.isAbsolute(file)
          ? file
          : path.join(import.meta.dirname, file);
        res.writeHead(200, {
          'Content-Type':
            mime[path.extname(target)] || 'application/octet-stream',
          'Cache-Control': 'no-store',
        });
        return res.end(await readFile(target));
      }
      if (
        req.method !== 'POST' ||
        req.headers['x-editor-token'] !== token ||
        req.headers['content-type'] !== 'application/json'
      )
        return json({ error: '无效本地请求' }, 403);
      const chunks = [];
      let length = 0;
      const videoUpload = url.pathname === '/api/upload-video';
      // JSON carries Base64: allow its expansion plus a small metadata envelope.
      const bodyLimit = videoUpload ? Math.ceil(50 * 1024 * 1024 / 3) * 4 + 4096 : 140 * 1024 * 1024;
      if (videoUpload && Number(req.headers['content-length']) > bodyLimit) {
        req.resume(); return json({ error: '视频文件超过服务器允许的上传大小（50 MB）' }, 413);
      }
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        length += chunk.length;
        if (length > bodyLimit) {
          req.resume(); return json({ error: videoUpload ? '视频文件超过服务器允许的上传大小（50 MB）' : '请求体过大' }, 413);
        }
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (mutationBusy) throw Error('另一项保存或资源操作正在进行，请稍后重试');
      mutationBusy = true;
      ownsMutation = true;
      if (url.pathname === '/api/save')
        return json(await save(body.data, body.revision));
      if (url.pathname === '/api/restore') {
        const names = (await readdir(backups))
          .filter((n) => /^site-data\.\d.*\.bak$/.test(n))
          .sort();
        if (!names.length) throw Error('暂无可恢复版本');
        return json(
          await save(
            parse(await readFile(path.join(backups, names.at(-1)), 'utf8'))
              .data,
            body.revision,
          ),
        );
      }
      if (url.pathname === '/api/upload') {
        if (
          !/^[a-z0-9-]{1,70}$/.test(body.name) ||
          !['png', 'jpg', 'jpeg', 'webp', 'avif'].includes(body.extension)
        )
          throw Error('非法文件类型或名称');
        if (
          typeof body.bytes !== 'string' ||
          !/^[A-Za-z0-9+/]*={0,2}$/.test(body.bytes)
        )
          throw Error('非法文件数据');
        const bytes = Buffer.from(body.bytes, 'base64');
        if (!bytes.length || bytes.length > 20 * 1024 * 1024)
          throw Error('图片上限为 20 MB');
        const ext = body.extension;
        const valid =
          ext === 'png'
            ? bytes
                .subarray(0, 8)
                .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
            : ['jpg', 'jpeg'].includes(ext)
              ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
              : ext === 'webp'
                ? bytes.toString('ascii', 0, 4) === 'RIFF' &&
                  bytes.toString('ascii', 8, 12) === 'WEBP'
                : bytes.toString('ascii', 4, 8) === 'ftyp' &&
                  /avif|avis/.test(bytes.toString('ascii', 8, 32));
        if (!valid) throw Error('图片内容与扩展名不符');
        const dir = path.join(project, 'public/assets/content');
        await mkdir(dir, { recursive: true });
        if (
          !(await realpath(dir)).startsWith(
            (await realpath(path.join(project, 'public/assets'))) + path.sep,
          )
        )
          throw Error('资源目录越界');
        for (let i = 1; i < 10000; i++) {
          const name = `${body.name}${i === 1 ? '' : `-${i}`}.${ext}`;
          try {
            await writeFile(path.join(dir, name), bytes, { flag: 'wx' });
            return json({
              path: `/assets/content/${name}`,
              size: bytes.length,
            });
          } catch (error) {
            if (error.code !== 'EEXIST') throw error;
          }
        }
        throw Error('同名文件过多');
      }
      if (url.pathname === '/api/upload-video') {
        if (!/^[a-z0-9-]{1,70}$/.test(body.name) || !['mp4', 'webm'].includes(body.extension)) throw Error('仅支持 MP4 或 WebM 视频');
        if (typeof body.bytes !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(body.bytes)) throw Error('非法视频数据');
        const bytes = Buffer.from(body.bytes, 'base64');
        if (bytes.length > 50 * 1024 * 1024) return json({ error: '视频上限为 50 MB' }, 413);
        if (!bytes.length) throw Error('视频文件为空，请重新选择视频');
        const isMp4 = bytes.length >= 12 && bytes.toString('ascii', 4, 8) === 'ftyp';
        const isWebm = bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
        if ((body.extension === 'mp4' && !isMp4) || (body.extension === 'webm' && !isWebm)) throw Error('视频内容与扩展名不符');
        const dir = path.join(project, 'public/assets/videos');
        await mkdir(dir, { recursive: true });
        if (!(await realpath(dir)).startsWith((await realpath(path.join(project, 'public/assets'))) + path.sep)) throw Error('视频目录越界');
        for (let i = 1; i < 10000; i++) {
          const name = `${body.name}${i === 1 ? '' : `-${i}`}.${body.extension}`;
          try { await writeFile(path.join(dir, name), bytes, { flag: 'wx' }); return json({ path: `/assets/videos/${name}`, size: bytes.length }); }
          catch (error) { if (error.code !== 'EEXIST') throw error; }
        }
        throw Error('同名视频过多');
      }
      if (url.pathname === '/api/delete') {
        const current = await read();
        const refs = references(current.data, body.path);
        if (refs.length)
          throw Error(`该资源仍被 ${refs.length} 个内容项使用。`);
        // Existing assets may also be referenced by CSS and other source files.
        if (!/^\/assets\/(content\/[a-z0-9.-]+|videos\/[a-z0-9.-]+\.(mp4|webm))$/.test(body.path))
          throw Error('原有素材受到保护，只允许移除编辑器上传且未被引用的素材');
        const target = await assetFile(body.path);
        const trash = path.join(backups, 'assets');
        await mkdir(trash, { recursive: true });
        await rename(
          target,
          path.join(trash, `${Date.now()}-${path.basename(target)}`),
        );
        return json({ ok: true });
      }
      json({ error: 'Not found' }, 404);
    } catch (error) {
      console.error(`[editor-api] ${req.method} ${req.url}: ${error.message}`);
      if (!res.headersSent) json({ error: error.message || '本地编辑服务操作失败' }, 400);
      else res.end();
    } finally {
      if (ownsMutation) mutationBusy = false;
    }
  });
  server.on('clientError', (error, socket) => {
    console.error(`[editor-api] client error: ${error.message}`);
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  console.log(`VooCoo 内容编辑器：http://127.0.0.1:${server.address().port}/`);
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await startEditor();
