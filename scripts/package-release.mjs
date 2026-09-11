import { cp, mkdir, readdir, readFile, rm, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { validateRelease } from './validate-release.mjs';

const project = path.resolve(import.meta.dirname, '..');
const release = path.resolve(project, '..', 'weika-website-release');
const staging = path.join(project, 'dist', 'release-staging');
const source = path.join(project, 'dist', 'client');
// Replace only known build outputs; preserve the last good Release until validation.
await rm(staging, { recursive: true, force: true });
await mkdir(staging, { recursive: true });
for (const entry of await readdir(source)) {
  if (entry.startsWith('.') || ['_headers', 'vinext-client-entry-manifest.json'].includes(entry)) continue;
  await cp(path.join(source, entry), path.join(staging, entry), { recursive: true });
}
// Vinext exports routes as flat `route.html` files. Mirror each route as a
// directory index so common static servers can serve `/route/` without rewrites.
for (const entry of await readdir(staging)) {
  if (!entry.endsWith('.html') || ['index.html', '404.html'].includes(entry)) continue;
  const route = entry.slice(0, -'.html'.length);
  await mkdir(path.join(staging, route), { recursive: true });
  await cp(path.join(staging, entry), path.join(staging, route, 'index.html'));
}
// Use relative URLs in exported HTML so index.html can also be previewed by
// opening it directly from disk; they continue to resolve under HTTP(S).
async function makeHtmlUrlsRelative(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await makeHtmlUrlsRelative(file);
    else if (entry.name.endsWith('.html')) {
      const prefix = path.relative(path.dirname(file), staging).replaceAll('\\', '/') || '.';
      const html = await readFile(file, 'utf8');
      await writeFile(file, html.replace(/\b(src|href|poster)=(['"])\/(?!\/)/gi, (_, attribute, quote) => `${attribute}=${quote}${prefix}/`));
    }
  }
}
// Vinext generates its own 404; deliver the small server-independent error page.
await cp(path.join(project, 'public', '404.html'), path.join(staging, '404.html'));
await makeHtmlUrlsRelative(staging);
await validateRelease(staging);
await rm(release, { recursive: true, force: true });
await rename(staging, release);
await validateRelease(release);
const content = await readFile(path.join(project, 'content', 'site-data.ts'), 'utf8');
const placeholders = [...content.matchAll(/["']?status["']?\s*:\s*["']placeholder["']/g)].length;
if (placeholders) console.warn(`WARN: ${placeholders} customer content placeholder entries remain in content/site-data.ts. Replace them before formal delivery.`);
console.log('PASS: 客户静态 Release 已生成：' + release);
console.log('请将目录内容上传到 Web Server 根目录，通过 HTTP/HTTPS 访问。');
