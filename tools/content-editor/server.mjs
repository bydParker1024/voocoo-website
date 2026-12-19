import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { baseline, pack, compare } from './exchange.mjs';

async function refreshPreview(result, continuing) {
  const file=path.join(runtimeRoot,'web-state.json');
  const readState = async () => JSON.parse((await readFile(file,'utf8')).replace(/^\uFEFF/,''));
  try {
    const state = await readState().catch(error => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (!state && !continuing) return { ...result, preview:'未检测到本地预览，请在管理器点击「预览网站」。' };
    if (state && (state.project !== programRoot || state.dataRoot !== project)) {
      return { ...result, preview:'预览使用其他资源目录，请停止旧预览后重新打开。' };
    }
    await promisify(execFile)('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(programRoot,'scripts/start-dev.ps1')],{
      cwd:programRoot, windowsHide:true, maxBuffer:8*1024*1024,
      env:{...process.env,WEIKA_NO_OPEN:'1',WEIKA_DATA_ROOT:project},
    });
    const updated = await readState();
    if (updated.project !== programRoot || updated.dataRoot !== project ||
        updated.contentHash !== result.revision || !Number.isInteger(updated.port) ||
        updated.port < 3100 || updated.port > 3199) throw Error('预览版本与保存内容不一致');
    const url = 'http://127.0.0.1:'+updated.port+'/';
    const response = await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(5000)});
    if (!response.ok || response.headers.has('X-Weika-Preview')) throw Error('本地预览未同步');
    result.preview='预览已同步，请刷新 '+url;
  } catch(error) {
    console.error('[preview]',error);
    result.retryIfSuperseded = true;
    result.preview='预览未同步，请在管理器点击「预览网站」重新构建。';
  }
  return result;
}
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
import { programRoot } from '../../scripts/data-paths.mjs';
import { runtimeRoot } from '../../scripts/workspace-paths.mjs';
import { assertResourceWritable, inspectResourceFormat } from '../../scripts/resource-format.mjs';
import sharp from 'sharp';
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
const versionFile = path.join(programRoot, 'scripts/manager-version.json');
const editorVersion = JSON.parse(await readFile(versionFile, 'utf8')).editor;
function saveFailure(error) {
  const reason = String(error.message || '');
  const field = reason.match(/^(?:content\.)?cases\.(\d+)\.([\w]+):/);
  if (field && field[2] === 'title') return { code: 'CASE_NAME_REQUIRED', message: `第 ${Number(field[1]) + 1} 个案例的名称不能为空`, solution: '请填写案例名称后重新保存。', field: `cases.${field[1]}.title` };
  if (/文件已被其他窗口修改|保存期间源文件发生变化/.test(reason)) return { code: 'CONTENT_CONFLICT', message: '内容已被其他窗口或程序修改', solution: '请先复制当前未保存的文字，刷新编辑器读取最新内容，再重新填写并保存。' };
  if (/ID 必须唯一/.test(reason)) return { code: 'DUPLICATE_ID', message: `${reason.split(':')[0]} 中存在重复或非法 ID`, solution: '请检查重复的案例或内容编号，改为唯一的小写英文、数字或连字符。' };
  if (/图片不存在或无法读取/.test(reason)) return { code: 'IMAGE_MISSING', message: reason, solution: '请重新上传或更换对应图片，然后重新保存。', ...(field ? { field: `cases.${field[1]}.${field[2]}` } : {}) };
  if (['EACCES', 'EPERM', 'EBUSY', 'ENOENT'].includes(error.code)) return { code: `FILE_${error.code}`, message: error.code === 'ENOENT' ? '保存路径不存在' : error.code === 'EBUSY' ? '内容文件被其他程序占用' : '无法写入内容文件', solution: error.code === 'ENOENT' ? '请确认项目目录完整，再重新启动编辑器。' : '请关闭占用内容文件的程序，并确认项目目录可写后重试。' };
  if (/字段结构不匹配|类型错误|内容类型校验失败|语法错误|非法|应为|不存在|必须|不合法|格式/.test(reason)) return { code: 'DATA_INVALID', message: reason, solution: '请检查提示的内容项与字段，修正后重新保存。', ...(field ? { field: `cases.${field[1]}.${field[2]}` } : {}) };
  return { code: 'SAVE_UNKNOWN', message: '发生未识别的保存错误', solution: '请查看编辑器启动窗口中的错误信息，或重新启动编辑器后再试。' };
}
export async function startEditor(port = 4310) {
  if (process.env.NODE_ENV === 'production') throw Error('内容编辑器仅限本地开发环境');
  const token = randomBytes(24).toString('hex');
  // ponytail: one local writer; a second write can retry after the current one.
  let mutationBusy = false;
  let pending;
  let latestPreview = null;
  let rebuilding = false;
  async function drainPreviews() {
    rebuilding = true;
    try {
      let continuing = false;
      while (latestPreview?.running) {
        const job = latestPreview;
        const result = await refreshPreview({revision:job.revision}, continuing);
        job.message = result.preview;
        job.running = false;
        // A superseded build may already have stopped the previous server.
        continuing = result.retryIfSuperseded === true;
      }
    } finally { rebuilding = false; }
  }
  function queuePreview(result) {
    latestPreview = {
      id: randomBytes(12).toString('hex'), revision:result.revision, running:true,
      message:'后台正在更新预览，可继续编辑。'
    };
    if (!rebuilding) void drainPreviews();
    return { ...result, previewJob:latestPreview.id };
  }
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
        if (url.pathname === '/api/version') return json(JSON.parse(await readFile(versionFile, 'utf8')));
        if (url.pathname === '/api/health') return json({ ok: true, version: editorVersion, dataRoot: project, resourceFormat: inspectResourceFormat(project) });
        if (url.pathname === '/api/content') {
          const current = await read();
          return json({
            data: current.data,
            revision: current.revision,
            token,
            previewJob: latestPreview?.revision === current.revision ? latestPreview.id : null,
          });
        }
        if (url.pathname === '/api/preview-status') return json({job:latestPreview});
        if (url.pathname === '/api/preview') {
          try {
            const state = JSON.parse((await readFile(path.join(runtimeRoot, 'web-state.json'), 'utf8')).replace(/^\uFEFF/, ''));
            if (state.project !== programRoot || state.dataRoot !== project || !Number.isInteger(state.port) || state.port < 3100 || state.port > 3199) throw Error('网页状态无效或正在读取另一数据目录');
            const previewUrl = `http://127.0.0.1:${state.port}/`;
            const r = await fetch(previewUrl, {
              signal: AbortSignal.timeout(4000),
            });
            return json({ available: r.ok, url: previewUrl });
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
              '/favicon.ico': path.join(project, 'public/favicon.png'),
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
        (req.headers['content-type'] !== 'application/json' && !(url.pathname === '/api/compare' && req.headers['content-type'] === 'application/octet-stream'))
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
      const body = url.pathname === '/api/compare' ? Buffer.concat(chunks) : JSON.parse(Buffer.concat(chunks).toString('utf8'));
      assertResourceWritable(project);
      if (mutationBusy) throw Error('另一项保存或资源操作正在进行，请稍后重试');
      mutationBusy = true;
      ownsMutation = true;
      if (url.pathname === '/api/compare') {
        pending = null;
        const current = await read();
        const plan = await compare(current.data,body);
        const id = randomBytes(16).toString('hex');
        pending = { id, revision:current.revision, plan, expires:Date.now()+900000 };
        return json({ ...plan, id, revision:current.revision });
      }
      if (url.pathname === '/api/apply') {
        if (!pending || pending.id !== body.id || pending.revision !== body.revision || pending.expires < Date.now()) throw Error('对比已过期，请重新导入');
        const {plan} = pending;
        pending = null;
        return json(queuePreview(await plan.apply(body.indices,body.revision)));
      }
      if (['/api/save','/api/export','/api/base'].includes(url.pathname)) {
        const current = await read();
        if (body.revision !== current.revision) throw Error('文件已被其他窗口修改，请重新读取后编辑');
        if (url.pathname === '/api/export') {
          const bytes = await pack(current.data,body.zip);
          res.writeHead(200,{'Content-Type':'application/octet-stream','Cache-Control':'no-store'});
          return res.end(bytes);
        }
        await baseline(current.data,url.pathname === '/api/base');
        if (url.pathname === '/api/base') { pending=null; return json({ok:true}); }
        return json(queuePreview(await save(body.data, body.revision)));
      }
      if (url.pathname === '/api/restore') {
        const names = (await readdir(backups))
          .filter((n) => /^site-data\.\d.*\.bak$/.test(n))
          .sort();
        if (!names.length) throw Error('暂无可恢复版本');
        return json(
          queuePreview(await save(
            parse(await readFile(path.join(backups, names.at(-1)), 'utf8'))
              .data,
            body.revision,
          )),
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
        assertResourceWritable(project);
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
            assertResourceWritable(project);
            await writeFile(path.join(dir, name), bytes, { flag: 'wx' });
            if (['png', 'jpg', 'jpeg', 'webp', 'avif'].includes(ext)) {
              const previewName = name.replace(/\.(?:png|jpe?g|webp|avif)$/i, '.preview.webp');
              assertResourceWritable(project);
              await sharp(bytes).rotate().resize({ width: 720, height: 720, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78, effort: 4 }).toFile(path.join(dir, previewName));
            }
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
        assertResourceWritable(project);
        await mkdir(dir, { recursive: true });
        if (!(await realpath(dir)).startsWith((await realpath(path.join(project, 'public/assets'))) + path.sep)) throw Error('视频目录越界');
        for (let i = 1; i < 10000; i++) {
          const name = `${body.name}${i === 1 ? '' : `-${i}`}.${body.extension}`;
          try { assertResourceWritable(project); await writeFile(path.join(dir, name), bytes, { flag: 'wx' }); return json({ path: `/assets/videos/${name}`, size: bytes.length }); }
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
        assertResourceWritable(project);
        const trash = path.join(backups, 'assets');
        await mkdir(trash, { recursive: true });
        const removedAt = Date.now();
        assertResourceWritable(project);
        await rename(target, path.join(trash, `${removedAt}-${path.basename(target)}`));
        if (body.path.startsWith('/assets/content/') && /\.(?:png|jpe?g|webp|avif)$/i.test(target)) {
          const preview = target.replace(/\.(?:png|jpe?g|webp|avif)$/i, '.preview.webp');
          if (preview !== target && await stat(preview).catch(() => null)) {
            assertResourceWritable(project);
            await rename(preview, path.join(trash, `${removedAt}-${path.basename(preview)}`));
          }
        }
        return json({ ok: true });
      }
      json({ error: 'Not found' }, 404);
    } catch (error) {
      console.error(`[editor-api] ${req.method} ${req.url}:`, error);
      if (!res.headersSent) {
        const failure = req.url === '/api/save' ? saveFailure(error) : null;
        json({ error: failure || error.message || '本地编辑服务操作失败' }, failure ? failure.code === 'CONTENT_CONFLICT' ? 409 : failure.code === 'SAVE_UNKNOWN' || failure.code.startsWith('FILE_') ? 500 : 400 : 400);
      }
      else res.end();
    } finally {
      if (ownsMutation) mutationBusy = false;
    }
  });
  server.on('clientError', (error, socket) => {
    if (error.code === 'ECONNRESET') return socket.destroy();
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
  await startEditor(Number(process.env.WEIKA_EDITOR_PORT || 4310));
