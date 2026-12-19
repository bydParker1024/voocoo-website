import { spawnSync } from 'node:child_process';
import { mkdir, open, writeFile, readFile, rm, stat, statfs } from 'node:fs/promises';
import path from 'node:path';
import { buildRoot, buildSource, contentDigest, revisionFile } from './workspace-paths.mjs';
import { programRoot } from './data-paths.mjs';

const node = process.execPath;
const childEnv = { ...process.env, WEIKA_PROGRAM_ROOT: programRoot };
await mkdir(buildRoot, { recursive: true }).catch(() => { throw Error('构建目录不可访问或不可写'); });
const space = await statfs(buildRoot).catch(() => { throw Error('无法检查构建目录可用空间'); });
const minimum = Number(process.env.WEIKA_BUILD_MIN_FREE_BYTES || 512 * 1024 * 1024);
if (!Number.isFinite(minimum) || minimum < 0) throw Error('构建磁盘空间阈值无效');
if (space.bavail * space.bsize < minimum) throw Error('构建目录可用空间不足');
const probe = path.join(buildRoot, `.write-probe-${process.pid}-${Date.now()}`);
const writable = await open(probe, 'wx').catch(() => { throw Error('构建目录不可写'); });
await writable.close();
await rm(probe);
const lock = path.join(buildRoot, 'build.lock');
let handle;
try { handle = await open(lock, 'wx'); }
catch (error) {
  if (error.code !== 'EEXIST') throw error;
  const pid = Number((await readFile(lock, 'utf8').catch(() => '')).trim());
  if (!pid && Date.now() - (await stat(lock)).mtimeMs < 10_000) throw Error('同一资源目录的构建任务正在准备，请稍后重试');
  let alive = false;
  try { if (pid > 0) { process.kill(pid, 0); alive = true; } } catch (error) { if (error.code === 'EPERM') alive = true; }
  if (alive) throw Error('同一资源目录已有构建任务，请等待完成');
  await rm(lock);
  handle = await open(lock, 'wx');
}
try {
  await handle.writeFile(String(process.pid));
  const before = await contentDigest();
  const prepare = spawnSync(node, ['scripts/prepare-build-workspace.mjs'], { encoding: 'utf8' });
  if (prepare.status !== 0) throw Error(prepare.stderr || '无法准备构建工作目录');
  if (prepare.stdout.trim() !== buildSource) throw Error('构建工作目录不一致');
  const hostingFile = path.join(buildSource, '.openai', 'hosting.json');
  try {
    const hosting = JSON.parse(await readFile(hostingFile, 'utf8'));
    if (!Object.hasOwn(hosting, 'd1') || !Object.hasOwn(hosting, 'r2')) throw Error('配置字段缺失');
  } catch (cause) {
    throw Error('网站构建配置 .openai/hosting.json 缺失或损坏，请用新版安装包修复安装。', {cause});
  }
  for (const script of ['prepare-case-gallery.mjs', 'prepare-home-case-summaries.mjs']) {
    const result = spawnSync(node, [`scripts/${script}`], { cwd: buildSource, stdio: 'inherit', env: childEnv });
    if (result.status !== 0) process.exitCode = result.status || 1;
    if (process.exitCode) break;
  }
  if (!process.exitCode) {
    const result = spawnSync(node, ['node_modules/vinext/dist/cli.js', 'build'], { cwd: buildSource, stdio: 'inherit', env: { ...childEnv, WEIKA_BUILD_MODE: '1' } });
    if (result.error || result.status !== 0) throw result.error || Error('网站构建失败，退出码 ' + result.status);
    if (before !== await contentDigest()) throw Error('构建期间内容已变更，请重新生成。');
    await writeFile(revisionFile, before);
  }
} finally {
  await handle.close();
  await rm(lock, { force: true });
}
