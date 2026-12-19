import { cp, mkdir, readFile, realpath, rename, rm, rmdir, stat, symlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { dataRoot, programRoot } from './data-paths.mjs';
import { buildRoot, buildSource } from './workspace-paths.mjs';
const targetSource = process.argv.includes('--dev') ? path.join(buildRoot, 'dev-source') : buildSource;

if (buildRoot === programRoot || buildRoot.startsWith(programRoot + path.sep) || buildRoot === dataRoot || buildRoot.startsWith(dataRoot + path.sep)) {
  throw Error('构建工作目录不能位于程序或客户资源目录内');
}
await stat(path.join(programRoot, 'package.json'));
await stat(path.join(programRoot, 'node_modules', 'vinext', 'dist', 'cli.js'));
await stat(path.join(programRoot, 'node_modules', 'sharp', 'package.json')).catch(() => {
  throw Error('安装目录缺少 sharp 图片处理依赖，请重新安装完整的唯卡管理器。');
});
await mkdir(buildRoot, { recursive: true });
await rm(targetSource, { recursive: true, force: true });
const skip = new Set(['.git', 'node_modules', 'runtime', 'public', 'dist', '.wrangler', '.vinext', '.vite', '.next', 'checks']);
await cp(programRoot, targetSource, {
  recursive: true,
  filter: (file) => {
    const rel = path.relative(programRoot, file);
    if (!rel) return true;
    const parts = rel.split(path.sep);
    return !parts.some((part) => skip.has(part) || part.startsWith('.local-') || part.startsWith('.env') || part.endsWith('.log')) && !rel.startsWith('tools' + path.sep + 'node22');
  },
});
const modules = path.join(targetSource, 'node_modules');
const manifest = JSON.parse(await readFile(path.join(programRoot, 'package.json'), 'utf8'));
let useCopy = Boolean(process.env.WEIKA_COPY_BUILD_MODULES);
if (!useCopy) {
  await mkdir(modules);
  const linked = [];
  try {
    for (const name of Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })) {
      const link = path.join(modules, name);
      await mkdir(path.dirname(link), { recursive: true });
      await symlink(path.join(programRoot, 'node_modules', name), link, process.platform === 'win32' ? 'junction' : 'dir');
      linked.push(link);
      await stat(path.join(link, 'package.json'));
    }
    const check = spawnSync(process.execPath, ['--input-type=module', '-e', "await import('sharp')"], { cwd: targetSource });
    if (check.status !== 0) useCopy = true;
  } catch { useCopy = true; }
  if (useCopy) {
    for (const link of linked.reverse()) await rmdir(link);
    await rm(modules, { recursive: true, force: true });
  }
}
if (useCopy) {
  const lock = await readFile(path.join(programRoot, 'package-lock.json'));
  const version = createHash('sha256').update(lock).digest('hex').slice(0, 16);
  const cache = path.join(buildRoot, `dependencies-${version}`, 'node_modules');
  if (!(await stat(path.join(cache, 'sharp', 'package.json')).catch(() => null))) {
    const staged = path.join(buildRoot, `dependencies-${version}.incomplete-${process.pid}`, 'node_modules');
    await cp(await realpath(path.join(programRoot, 'node_modules')), staged, { recursive: true });
    await stat(path.join(staged, 'sharp', 'package.json'));
    await rename(path.dirname(staged), path.dirname(cache));
  }
  try { await symlink(cache, modules, process.platform === 'win32' ? 'junction' : 'dir'); await stat(path.join(modules, 'sharp', 'package.json')); }
  catch { await rmdir(modules).catch(() => {}); await cp(cache, modules, { recursive: true }); }
}
process.stdout.write(targetSource);
