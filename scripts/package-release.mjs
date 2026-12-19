import { cp, mkdir, readdir, readFile, rm, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { validateRelease } from './validate-release.mjs';
import { optimizeReleaseImages } from './optimize-release-images.mjs';
import { dataRoot, publicRoot } from './data-paths.mjs';
import { copyCurrentAssets } from './copy-current-assets.mjs';
import { buildRoot, buildSource, userDataRoot, verifyBuiltContent } from './workspace-paths.mjs';

const project = path.resolve(import.meta.dirname, '..');
const releaseRoot = path.join(userDataRoot, 'Releases');
const release = process.argv[2] ? path.resolve(process.argv[2]) : '';
const staging = path.join(buildRoot, 'release-staging');
const source = path.join(buildSource, 'dist', 'client');
if (!release || path.relative(releaseRoot, release).startsWith('..') || path.relative(releaseRoot, release) === '') throw new Error('Release 输出路径必须是 Release 根目录下的新版本文件夹。');
if (await (async () => { try { await readdir(release); return true; } catch { return false; } })()) throw new Error(`Release 版本已存在，已取消以保护历史交付：${release}`);
// Replace only known build outputs; preserve the last good Release until validation.
await verifyBuiltContent();
await rm(staging, { recursive: true, force: true });
await mkdir(staging, { recursive: true });
for (const entry of await readdir(source)) {
  if (entry.startsWith('.') || ['_headers', 'vinext-client-entry-manifest.json'].includes(entry)) continue;
  await cp(path.join(source, entry), path.join(staging, entry), { recursive: true });
}
await copyCurrentAssets(staging);
for (const rel of JSON.parse(await readFile(path.join(buildSource, 'gallery-assets.json'), 'utf8'))) {
  const dest = path.join(staging, 'assets/content', rel);
  await mkdir(path.dirname(dest), { recursive: true });
  await cp(path.join(buildRoot, 'generated-assets', rel), dest);
}
// Vinext exports routes as `route.html` files. Mirror every route (including
// nested case pages) as a directory index for standard static-server URLs.
async function htmlFiles(dir, files = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await htmlFiles(file, files);
    else if (entry.name.endsWith('.html')) files.push(file);
  }
  return files;
}
for (const file of await htmlFiles(staging)) {
  if (['index.html', '404.html'].includes(path.basename(file))) continue;
  const route = path.join(path.dirname(file), path.basename(file, '.html'));
  await mkdir(route, { recursive: true });
  await cp(file, path.join(route, 'index.html'));
}
// Rewrite only user navigation for file:// previews. Canonical and other SEO
// links retain their public URL shape; resources remain relative under either
// file:// or HTTP(S).
async function makeHtmlUrlsRelative(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await makeHtmlUrlsRelative(file);
    else if (entry.name.endsWith('.html')) {
      const prefix = path.relative(path.dirname(file), staging).replaceAll('\\', '/') || '.';
      const localPath = (value) => {
        const [pathname, suffix = ''] = value.split(/(?=[?#])/);
        const target = pathname === '/' ? 'index.html' : `${pathname.slice(1)}${pathname.endsWith('/') ? 'index.html' : ''}`;
        return `${prefix}/${target}${suffix}`;
      };
      let html = await readFile(file, 'utf8');
      html = html.replace(/<a\b[^>]*>/gi, (tag) => tag.replace(/\bhref=(['"])\/(?!\/)([^"']*)\1/i, (_, quote, value) => `href=${quote}${localPath('/' + value)}${quote}`));
      html = html.replace(/<(?!a\b)(?:link|script|img|video|source)\b[^>]*>/gi, (tag) => {
        if (/\brel=(['"])[^'"]*\bcanonical\b/i.test(tag)) return tag;
        return tag.replace(/\b(src|href|poster)=(['"])\/(?!\/)/gi, (_, attribute, quote) => `${attribute}=${quote}${prefix}/`);
      });
      await writeFile(file, html);
    }
  }
}
// Vinext generates its own 404; deliver the small server-independent error page.
await cp(path.join(publicRoot, '404.html'), path.join(staging, '404.html'));
await makeHtmlUrlsRelative(staging);
await optimizeReleaseImages(staging);
await validateRelease(staging);
await mkdir(releaseRoot, { recursive: true });
await verifyBuiltContent();
await rename(staging, release);
await validateRelease(release);
const content = await readFile(path.join(dataRoot, 'content', 'site-data.ts'), 'utf8');
const placeholders = [...content.matchAll(/["']?status["']?\s*:\s*["']placeholder["']/g)].length;
if (placeholders) console.warn(`WARN: ${placeholders} customer content placeholder entries remain in content/site-data.ts. Replace them before formal delivery.`);
console.log('PASS: 客户静态 Release 已生成：' + release);
console.log('请将目录内容上传到 Web Server 根目录，通过 HTTP/HTTPS 访问。');
