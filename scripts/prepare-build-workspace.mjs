import { cp, mkdir, readFile, rm, stat, symlink } from 'node:fs/promises';
import path from 'node:path';
import { dataRoot, programRoot } from './data-paths.mjs';
import { buildRoot, buildSource } from './workspace-paths.mjs';
const targetSource = process.argv.includes('--dev') ? path.join(buildRoot, 'dev-source') : buildSource;

if (buildRoot === programRoot || buildRoot.startsWith(programRoot + path.sep) || buildRoot === dataRoot || buildRoot.startsWith(dataRoot + path.sep)) {
  throw Error('构建工作目录不能位于程序或客户资源目录内');
}
await stat(path.join(programRoot, 'package.json'));
await stat(path.join(programRoot, 'node_modules', 'vinext', 'dist', 'cli.js'));
await mkdir(buildRoot, { recursive: true });
await rm(targetSource, { recursive: true, force: true });
const skip = new Set(['.git', 'node_modules', 'public', 'dist', '.wrangler', '.vinext', '.vite', '.next', 'checks']);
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
await mkdir(modules);
const manifest = JSON.parse(await readFile(path.join(programRoot, 'package.json'), 'utf8'));
for (const name of Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })) {
  const link = path.join(modules, name);
  await mkdir(path.dirname(link), { recursive: true });
  await symlink(path.join(programRoot, 'node_modules', name), link, process.platform === 'win32' ? 'junction' : 'dir');
}
process.stdout.write(targetSource);
