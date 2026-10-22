import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function validateRelease(root) {
  root = path.resolve(root);
  const files = new Set();
  async function walk(dir) {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      const file = path.join(dir, item.name);
      if (item.isDirectory()) await walk(file);
      else files.add(path.relative(root, file).replaceAll('\\', '/'));
    }
  }
  await walk(root);
  const errors = [];
  let references = 0;
  function check(url, owner, documentRelative = false) {
    url = url.replaceAll('&amp;', '&').replaceAll('&#x27;', "'").replaceAll('&quot;', '"').replace(/^["']|["']$/g, '').trim();
    if (!url || /^(?:data:|https?:|mailto:|tel:|#|\/\/)/i.test(url)) return;
    if (url.includes('${')) return;
    try { url = decodeURIComponent(url.split(/[?#]/)[0]); } catch { errors.push(`${owner}: invalid URL ${url}`); return; }
    const resolved = path.posix.normalize(url.startsWith('/') ? url.slice(1) : path.posix.join(documentRelative ? '' : path.posix.dirname(owner), url));
    const target = resolved === '.' || resolved === './' || resolved === '' ? 'index.html' : resolved.replace(/\/$/, '');
    references++;
    const optimizedImage = target.replace(/\.(?:jpe?g|png)$/i, '.webp');
    const previewImage = target.replace(/\.(?:jpe?g|png|webp|avif)$/i, '.preview.webp');
    if (!files.has(target) && !files.has(optimizedImage) && !files.has(previewImage) && !files.has(`${target}.html`) && !files.has(`${target}/index.html`)) errors.push(`${owner}: missing or case-mismatched ${url} => ${target}`);
  }
  for (const required of ['index.html', '404.html', 'robots.txt', 'sitemap.xml']) if (!files.has(required)) errors.push(`Missing ${required}`);
  const homepage = files.has('index.html') ? await readFile(path.join(root, 'index.html'), 'utf8') : '';
  const icons = [...homepage.matchAll(/<link\b(?=[^>]*\brel=["'][^"']*\bicon\b[^"']*["'])[^>]*\bhref=["']([^"']+)["']/gi)];
  if (!icons.length) errors.push('Homepage is missing an icon link');
  else for (const icon of icons) check(icon[1], 'index.html');
  for (const file of files) {
    if (/(?:^|\/)editor(?:[-.][^/]*)?\.(?:js|css)$/.test(file)) errors.push(`Private/development file: ${file}`);
    if (/(?:^|\/)(?:\.[^/]+|node_modules|src|scripts|server|editor|tools|backups|content-editor)(?:\/|$)|\.(?:map|ts|tsx|log|env|cmd|ps1|bak|tmp)$/.test(file)) errors.push(`Private/development file: ${file}`);
    // Media bytes are not source text; their URLs are checked in HTML/JS below.
    if (!/\.(?:html|css|js|json|rsc|txt|svg)$/.test(file)) continue;
    const text = await readFile(path.join(root, file), 'utf8');
    if (/x-editor-token|\/api\/(?:upload|save|restore)|VooCoo 内容编辑器|editor\.css|editor\.js/.test(text)) errors.push(`Editor code leaked into Release: ${file}`);
    if (/localhost|127\.0\.0\.1|file:\/\/|\b[A-Za-z]:\\|\.\.\/src\/|-----BEGIN .*PRIVATE KEY|(?:sk-proj-|ghp_)[A-Za-z0-9_-]{15,}/i.test(text)) errors.push(`Development path or credential pattern: ${file}`);
    if (file.endsWith('.html')) {
      for (const m of text.matchAll(/\b(?:src|href|poster)=["']([^"']+)["']/gi)) check(m[1], file);
      for (const m of text.matchAll(/\bsrcset=["']([^"']+)["']/gi)) for (const candidate of m[1].split(',')) check(candidate.trim().split(/\s+/)[0], file);
      for (const m of text.matchAll(/url\(\s*["']?([^)'"\s]+)["']?\s*\)/gi)) check(m[1], file, true);
      if (file === 'index.html') {
        for (const expression of [/<!doctype html>/i, /<html[^>]+lang="zh-CN"/i, /charset="utf-8"/i, /name="viewport"/i, /<title>[^<]+<\/title>/i, /name="description"/i, /<main[ >]/i, /<header[ >]/i, /<nav[ >]/i, /<footer[ >]/i]) if (!expression.test(text)) errors.push(`HTML requirement: ${expression}`);
        if ((text.match(/<h1[ >]/g) || []).length !== 1) errors.push('Homepage must contain exactly one H1');
        if (/<meta[^>]+(?:noindex|nofollow)/i.test(text)) errors.push('Homepage blocks indexing');
        const ids = new Set([...text.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
        for (const m of text.matchAll(/href="#([^"]+)"/g)) if (!ids.has(m[1])) errors.push(`Broken anchor: ${m[1]}`);
      }
    }
    if (file.endsWith('.css')) for (const m of text.matchAll(/url\(\s*["']?([^)'"\s]+)["']?\s*\)/gi)) check(m[1], file);
    if (file.endsWith('.js')) {
      for (const m of text.matchAll(/["'`]((?:\.\.?\/|\/)[^"'`\s${}]+\.(?:js|css|png|jpe?g|webp|svg|gif|avif|ico|woff2?|ttf|mp4|webm)(?:\?[^"'`\s]*)?)["'`]/gi)) check(m[1], file);
    }
  }
  // Current dynamic image paths use basenames from page arrays/conditionals.
  // Browser checks cover runtime paths; update this rule if that convention changes.
  const page = await readFile(path.resolve(import.meta.dirname, '../app/page.tsx'), 'utf8');
  for (const m of page.matchAll(/["']([^"'`/\s]+\.(?:png|jpe?g|webp|svg|gif|avif|mp4|webm))["']/gi)) check('/assets/' + m[1], 'app/page.tsx');
  const robots = files.has('robots.txt') ? await readFile(path.join(root, 'robots.txt'), 'utf8') : '';
  if (/Disallow:\s*\/\s*(?:$|\r?\n)/i.test(robots)) errors.push('robots.txt blocks the site');
  const sitemap = files.has('sitemap.xml') ? await readFile(path.join(root, 'sitemap.xml'), 'utf8') : '';
  const locations = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/gi)].map(([, url]) => url);
  if (!/<urlset\b[^>]*xmlns=["']http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9["']/i.test(sitemap) || !locations.length || locations.some((url) => !url.startsWith('https://www.wkcheyi.com/'))) errors.push('sitemap.xml must contain absolute HTTPS URLs on www.wkcheyi.com');
  for (const url of locations) {
    if (!url.startsWith('https://www.wkcheyi.com/')) continue;
    const route = url.slice('https://www.wkcheyi.com/'.length).replace(/\/$/, '');
    if (!files.has(route ? `${route}/index.html` : 'index.html')) errors.push(`sitemap.xml lists a missing page: ${url}`);
  }
  if (errors.length) throw new Error('Release validation failed:\n' + [...new Set(errors)].join('\n'));
  const bytes = (await Promise.all([...files].map(f => stat(path.join(root, f))))).reduce((n, s) => n + s.size, 0);
  console.log(`PASS: ${files.size} files, ${references} resource references, ${(bytes / 1048576).toFixed(2)} MiB; HTML/SEO/private-file checks passed.`);
  return { files: files.size, references, bytes };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await validateRelease(process.argv[2] || path.resolve(import.meta.dirname, '../../weika-website-release'));
}
