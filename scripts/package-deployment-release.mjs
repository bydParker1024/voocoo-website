import { publicRoot } from './data-paths.mjs';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, rename } from 'node:fs/promises';
import path from 'node:path';
import { validateRelease } from './validate-release.mjs';
import { optimizeReleaseImages } from './optimize-release-images.mjs';
import { copyCurrentAssets } from './copy-current-assets.mjs';
import { buildRoot, buildSource, userDataRoot, verifyBuiltContent } from './workspace-paths.mjs';

const project = path.resolve(import.meta.dirname, '..');
const releaseRoot = path.resolve(project, '..', '部署网站release');
const managerRoot = path.resolve(project, '..', 'weika-website-release');
const userRoot = path.join(userDataRoot, 'Releases');
const temporaryRoot = path.join(buildRoot, 'temporary-release');
const release = process.argv[2] ? path.resolve(process.argv[2]) : '';
const customRoot = process.argv[3] ? path.resolve(process.argv[3]) : null;
const source = path.join(buildSource, 'dist', 'client');

if (!release || ![releaseRoot, managerRoot, userRoot, temporaryRoot, customRoot].filter(Boolean).some((root) => {
  const relative = path.relative(root, release);
  return relative && !relative.startsWith('..') && !path.isAbsolute(relative) && !relative.includes(path.sep);
})) {
  throw new Error('部署 Release 输出路径必须是允许输出目录下的新版本文件夹。');
}
try { await readdir(release); throw new Error(`版本已存在，已取消以保护历史部署版本：${release}`); } catch (error) { if (error.code !== 'ENOENT') throw error; }

await verifyBuiltContent();
// Stage beside the final release: Windows cannot rename C: to D: (EXDEV).
await mkdir(path.dirname(release), { recursive: true });
const staging = await mkdtemp(path.join(path.dirname(release), '.weika-staging-'));
try {
  for (const entry of await readdir(source)) {
    if (!entry.startsWith('.') && !['_headers', 'vinext-client-entry-manifest.json'].includes(entry)) {
      await cp(path.join(source, entry), path.join(staging, entry), { recursive: true });
    }
  }
  await copyCurrentAssets(staging);
  for (const rel of JSON.parse(await readFile(path.join(buildSource, 'gallery-assets.json'), 'utf8'))) {
    const dest = path.join(staging, 'assets/content', rel);
    await mkdir(path.dirname(dest), { recursive: true });
    await cp(path.join(buildRoot, 'generated-assets', rel), dest);
  }
  async function htmlFiles(dir, files = []) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) await htmlFiles(file, files);
      else if (entry.name.endsWith('.html')) files.push(file);
    }
    return files;
  }
  for (const file of await htmlFiles(staging)) {
    if (!['index.html', '404.html'].includes(path.basename(file))) {
      const route = path.join(path.dirname(file), path.basename(file, '.html'));
      await mkdir(route, { recursive: true });
      await cp(file, path.join(route, 'index.html'));
    }
  }
  await cp(path.join(publicRoot, '404.html'), path.join(staging, '404.html'));
  // Only the private local preview can skip production WebP encoding.
  const preview = release === path.join(temporaryRoot, 'preview-current');
  if (!preview) await optimizeReleaseImages(staging);
  await validateRelease(staging);
  await verifyBuiltContent();
  await rename(staging, release);
  if (!preview) await validateRelease(release);
} catch (error) {
  await rm(staging, { recursive: true, force: true });
  throw error;
}
console.log(`PASS: OpenResty 部署静态 Release 已生成：${release}`);
