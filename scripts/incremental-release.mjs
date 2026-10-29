import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { appendFile, cp, lstat, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { dataRoot } from './data-paths.mjs';

const root = path.resolve(import.meta.dirname, '..', '..', 'weika-website-release');
const stateDir = path.join(dataRoot, '.weika', 'release-state');
const stateFile = path.join(stateDir, 'deployed.json');
const stateFormat = path.join(stateDir, 'state-format.json');
const pendingFile = path.join(stateDir, 'pending.json');
async function releaseContext(write = false) {
  for (const part of [path.join(dataRoot, '.weika'), stateDir]) {
    const info = await lstat(part).catch(e => e.code === 'ENOENT' ? null : Promise.reject(e));
    if (info?.isSymbolicLink()) throw Error(`发布状态路径不能是链接：${part}`);
  }
  if (write) {
    const marker = await read(path.join(dataRoot, '.weika', 'resource-format.json')).catch(e => { if (e.code === 'ENOENT') throw Error('旧资源须先完成手动备份确认和安全初始化'); throw e; });
    if (marker?.kind !== 'weika-customer-resources' || marker.formatVersion !== 1) throw Error('资源格式不兼容');
  }
  let format;
  try { format = await read(stateFormat); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const directory = await lstat(stateDir).catch(e => e.code === 'ENOENT' ? null : Promise.reject(e));
    if (directory) throw Error('发布状态目录缺少结构版本，拒绝使用');
    if (!write) return null;
    await save(stateFormat, { kind: 'weika-release-state', formatVersion: 1 });
    return;
  }
  if (format?.kind !== 'weika-release-state' || format.formatVersion !== 1) throw Error('发布状态结构版本不兼容');
}
function requireServerProof(state, confirmed, version, checksum) {
  if (confirmed !== '--confirmed' || version !== state.version || checksum !== state.manifestSha256)
    throw Error('服务器基准尚未由当前操作人工确认，或本地发布记录已变化');
}
const validVersion = v => /^v?[0-9]+(?:\.[0-9]+)*(?:-[a-z0-9]+)?$/i.test(v) && v.length <= 60;
const safePath = p => typeof p === 'string' && p.length > 0 && !p.includes('\\') && !p.includes(':') && !p.startsWith('/') && p.split('/').every(s => s && s !== '.' && s !== '..');
// The editor stores customer uploads in assets/content and assets/videos; generated case variants use assets/content.
const mediaPath = p => /^(?:assets\/(?:content|videos)\/)/i.test(p) && /\.(?:png|jpe?g|webp|avif|gif|mp4|webm|mov)$/i.test(p);
const sha = file => new Promise((resolve, reject) => { const h = createHash('sha256'); createReadStream(file).on('data', b => h.update(b)).on('error', reject).on('end', () => resolve(h.digest('hex'))); });
async function files(dir, prefix = '', out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (!safePath(rel) || e.isSymbolicLink()) throw Error(`不安全的路径：${rel}`);
    if (e.isDirectory()) await files(path.join(dir, e.name), rel, out);
    else if (e.isFile()) out.push(rel);
    else throw Error(`不支持的文件类型：${rel}`);
  }
  return out;
}
async function manifest(dir, version) {
  const entries = {};
  for (const rel of await files(dir)) {
    const file = path.join(dir, ...rel.split('/'));
    entries[rel] = { size: (await stat(file)).size, sha256: await sha(file) };
  }
  return { format: 1, version, files: entries };
}
function check(m) {
  if (m?.format !== 1 || !validVersion(m.version) || !m.files || typeof m.files !== 'object') throw Error('Manifest 格式不兼容');
  for (const [p, v] of Object.entries(m.files)) if (!safePath(p) || !Number.isSafeInteger(v.size) || v.size < 0 || !/^[a-f0-9]{64}$/.test(v.sha256)) throw Error(`Manifest 文件记录无效：${p}`);
}
const read = async p => JSON.parse(await readFile(p, 'utf8'));
const save = async (p, data) => { await mkdir(path.dirname(p), { recursive: true }); await writeFile(p, JSON.stringify(data, null, 2) + '\n'); };
async function currentState() {
  await releaseContext();
  let state;
  try { state = await read(stateFile); } catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  if (!validVersion(state.version) || !/^[a-f0-9]{64}$/.test(state.manifestSha256)) throw Error('现有部署状态格式无效');
  const file = path.join(stateDir, `${state.version}.json`);
  if (await sha(file) !== state.manifestSha256) throw Error('现有部署 Manifest 校验失败');
  const m = await read(file); check(m);
  if (m.version !== state.version) throw Error('现有部署版本与 Manifest 不一致');
  return state;
}
const saveState = async (data) => {
  const temporary = `${stateFile}.tmp`;
  try { await save(temporary, data); await rename(temporary, stateFile); }
  catch (error) { await rm(temporary, { force: true }); throw error; }
};
const command = process.argv[2], version = process.argv[3];
if (command === 'baseline') {
  if (!validVersion(version)) throw Error('版本号无效');
  const source = process.argv[5] ? path.resolve(process.argv[5]) : path.join(root, version);
  const previous = await read(stateFile).catch(e => { if (e.code === 'ENOENT') return null; throw e; });
  if (previous) throw Error(`已确认部署版本为 ${previous.version}，不可覆盖基准`);
  if ((await stat(source)).isDirectory() === false) throw Error('历史完整 Release 目录不存在');
  const answer = process.argv[4];
  if (answer !== '--confirmed') throw Error('需要先人工确认服务器基准');
  const m = await manifest(source, version);
  await releaseContext(true);
  await save(path.join(stateDir, `${version}.json`), m);
  await saveState({ version, manifestSha256: await sha(path.join(stateDir, `${version}.json`)) });
  console.log(`基准已建立：${version}，${Object.keys(m.files).length} 个文件`);
} else if (command === 'status') {
  const state = await currentState();
  if (!state) throw Error('尚未建立部署基准');
  console.log(`已确认部署版本：${state.version}`);
} else if (command === 'package') {
  if (!validVersion(version)) throw Error('版本号无效');
  const source = path.resolve(process.argv[4]);
  const state = await currentState();
  if (!state) throw Error('尚未建立部署基准');
  requireServerProof(state, process.argv[6], process.argv[7], process.argv[8]);
  if (!validVersion(state.version) || version === state.version) throw Error('版本号或基准无效');
  const baseFile = path.join(stateDir, `${state.version}.json`);
  if (await sha(baseFile) !== state.manifestSha256) throw Error('已部署基准 Manifest 校验失败');
  const old = await read(baseFile); check(old);
  const next = await manifest(source, version);
  const pending = await read(pendingFile).catch(e => e.code === 'ENOENT' ? null : Promise.reject(e));
  if (pending && pending.baseManifestSha256 === state.manifestSha256) throw Error(`仍有待部署版本 ${pending.version}，请先确认或核对状态`);
  const outputRoot = process.argv[5] ? path.resolve(process.argv[5]) : root;
  const target = path.join(outputRoot, `${version}-update`);
  try { await stat(target); throw Error(`更新版本已存在：${target}`); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const added = [], changed = [], deleted = [];
  for (const [p, v] of Object.entries(next.files)) (old.files[p] ? (old.files[p].sha256 !== v.sha256 ? changed : null) : added)?.push(p);
  for (const p of Object.keys(old.files)) if (!next.files[p]) deleted.push(p);
  const included = Object.keys(next.files).filter(p => !mediaPath(p) || added.includes(p) || changed.includes(p));
  const update = { format: 2, from: state.version, to: version, baseManifestSha256: state.manifestSha256, added, changed, deleted, files: Object.fromEntries(included.map(p => [p, next.files[p]])), targetManifest: next };
  const stage = `${target}.staging`;
  if (await stat(stage).then(() => true).catch(e => e.code === 'ENOENT' ? false : Promise.reject(e))) throw Error(`暂存目录已存在：${stage}`);
  await mkdir(stage, { recursive: true });
  try {
    for (const p of included) { const dest = path.join(stage, ...p.split('/')); await mkdir(path.dirname(dest), { recursive: true }); await cp(path.join(source, ...p.split('/')), dest); }
    await mkdir(target);
    await save(path.join(target, 'update.json'), update);
    await save(path.join(target, 'manifest.json'), next);
    await writeFile(path.join(target, 'server-delete-list.txt'), deleted.length ? deleted.join('\n') + '\n' : '');
    const bytes = included.reduce((n, p) => n + next.files[p].size, 0);
    const report = `从 ${state.version} 更新到 ${version}\n新增 ${added.length}，修改 ${changed.length}，待删除 ${deleted.length}\n上传数据约 ${(bytes / 1048576).toFixed(2)} MiB\nZIP 可直接在宝塔网站根目录解压覆盖。${deleted.length ? '此次更新涉及删除文件。直接解压只能更新网页，无法删除服务器上的旧文件，请根据清单手动清理。未清理前不算完整同步。' : '本地验证通过后可完整同步。'}\n`;
    await writeFile(path.join(target, 'release-report.txt'), report);
    console.log(report);
  } catch (e) { await rm(stage, { recursive: true, force: true }); await rm(target, { recursive: true, force: true }); throw e; }
} else if (command === 'finalize') {
  if (!validVersion(version)) throw Error('版本号无效');
  const state = await currentState();
  if (!state) throw Error('尚未建立部署基准');
  const outputRoot = process.argv[4] ? path.resolve(process.argv[4]) : root;
  const target = path.join(outputRoot, `${version}-update`);
  const update = await read(path.join(target, 'update.json'));
  if (update.format !== 2 || update.from !== state.version || update.to !== version || update.baseManifestSha256 !== state.manifestSha256) throw Error('更新包与当前部署基准不匹配');
  const zip = path.join(target, `${version}-update.zip`);
  if (!(await stat(zip)).isFile()) throw Error('ZIP 不存在');
  const verified = spawnSync(process.env.WEIKA_PYTHON || 'python', [path.join(import.meta.dirname, 'verify-overlay-release.py'), zip, stateDir, '--package-only'], { encoding: 'utf8' });
  if (verified.status !== 0) throw Error(`ZIP 校验失败，不能登记待部署版本：${verified.stderr || verified.error?.message || ''}`);
  const pending = await read(pendingFile).catch(e => e.code === 'ENOENT' ? null : Promise.reject(e));
  if (pending && pending.baseManifestSha256 === state.manifestSha256) throw Error('已有待部署版本');
  const temporary = `${pendingFile}.tmp`;
  try { await save(temporary, { formatVersion: 1, version, baseManifestSha256: state.manifestSha256, updateSha256: await sha(path.join(target, 'update.json')) }); await rename(temporary, pendingFile); }
  catch (error) { await rm(temporary, { force: true }); throw error; }
  console.log(`待部署版本已登记：${version}`);
} else if (command === 'confirm') {
  if (!validVersion(version)) throw Error('版本号无效');
  const state = await currentState();
  if (!state) throw Error('尚未建立部署基准');
  const outputRoot = process.argv[5] ? path.resolve(process.argv[5]) : root;
  const update = await read(path.join(outputRoot, `${version}-update`, 'update.json'));
  const pending = await read(pendingFile).catch(e => { if (e.code === 'ENOENT') throw Error('当前资源没有对应的待部署任务，拒绝确认其他资源的更新包'); throw e; });
  if (pending.formatVersion !== 1 || pending.version !== version || pending.baseManifestSha256 !== state.manifestSha256 || pending.updateSha256 !== await sha(path.join(outputRoot, `${version}-update`, 'update.json'))) throw Error('待部署任务与当前资源或更新包不一致');
  if (update.format !== 2 || update.to !== version || state.version !== update.from || await sha(path.join(stateDir, `${state.version}.json`)) !== state.manifestSha256 || update.baseManifestSha256 !== state.manifestSha256) throw Error('仅能确认与当前基准匹配的新格式更新包');
  await stat(path.join(outputRoot, `${version}-update`, `${version}-update.zip`));
  if (update.deleted.length && process.argv[6] !== '--deletions-cleared') throw Error('有待删除文件，须先按清单人工清理并确认');
  const answer = process.argv[4];
  if (answer !== '--confirmed') throw Error('需要先人工确认服务器已部署并验证');
  const m = update.targetManifest; check(m);
  if (m.version !== version || JSON.stringify(await read(path.join(outputRoot, `${version}-update`, 'manifest.json'))) !== JSON.stringify(m)) throw Error('目标 Manifest 与更新包不一致');
  const file = path.join(stateDir, `${version}.json`);
  try { await stat(file); throw Error('该版本 Manifest 已存在，拒绝覆盖'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  await save(file, m);
  try { await saveState({ version, manifestSha256: await sha(file) }); }
  catch (error) { await rm(file, { force: true }); throw error; }
  await rm(pendingFile, { force: true }).catch(error => console.warn(`已推进部署版本，但待部署记录清理失败：${error.message}`));
  console.log(`已确认部署版本：${version}`);
} else if (command === 'reset') {
  if (!validVersion(version)) throw Error('版本号无效');
  const phrase = process.argv[4], kind = process.argv[5], source = path.resolve(process.argv[6] || '');
  if (phrase !== '--confirmed') throw Error('需要先人工确认服务器基准');
  const previous = await currentState();
  let next;
  if (kind === 'full') {
    if (path.basename(source) !== version || !(await stat(path.join(source, 'index.html'))).isFile()) throw Error('完整 Release 目录名或首页文件无效');
    next = await manifest(source, version);
  } else if (kind === 'manifest') {
    if (path.basename(source) !== `${version}-update`) throw Error('历史更新包目录与版本不符');
    const update = await read(path.join(source, 'update.json'));
    await stat(path.join(source, `${version}-update.zip`));
    if (update.format !== 1 || update.to !== version || !validVersion(update.from)) throw Error('历史更新包元数据无效');
    next = update.targetManifest;
    check(next);
    if (next.version !== version) throw Error('完整 Manifest 版本不符');
    if (JSON.stringify(await read(path.join(source, 'manifest.json'))) !== JSON.stringify(next)) throw Error('历史更新包完整 Manifest 校验失败');
    const saved = path.join(stateDir, `${version}.json`);
    if (await stat(saved).then(() => true).catch(e => { if (e.code === 'ENOENT') return false; throw e; })) {
      if (JSON.stringify(await read(saved)) !== JSON.stringify(next)) throw Error('历史 Manifest 与更新包记录不一致');
    }
  } else throw Error('基准来源必须是完整 Release 或已有完整 Manifest');
  check(next);
  await releaseContext(true);
  const nextFile = path.join(stateDir, `${version}.json`);
  const exists = await stat(nextFile).then(() => true).catch(e => { if (e.code === 'ENOENT') return false; throw e; });
  if (exists && JSON.stringify(await read(nextFile)) !== JSON.stringify(next)) throw Error('同版本历史 Manifest 内容不同，拒绝覆盖');
  const backup = path.join(stateDir, 'state-backups', `${new Date().toISOString().replaceAll(':', '-')}-${randomUUID()}`);
  await mkdir(backup, { recursive: true });
  const oldBytes = previous ? await readFile(stateFile) : null;
  if (previous) {
    await cp(stateFile, path.join(backup, 'deployed.json'));
    await cp(path.join(stateDir, `${previous.version}.json`), path.join(backup, `${previous.version}.json`));
  }
  if (!exists) await save(nextFile, next);
  try {
    await saveState({ version, manifestSha256: await sha(nextFile) });
    await appendFile(path.join(stateDir, 'baseline-history.jsonl'), JSON.stringify({ at: new Date().toISOString(), from: previous?.version ?? null, to: version, kind, source, backup }) + '\n');
  } catch (error) {
    if (oldBytes) { await writeFile(`${stateFile}.tmp`, oldBytes); await rename(`${stateFile}.tmp`, stateFile); }
    else await rm(stateFile, { force: true });
    throw error;
  }
  console.log(`部署基准已设置：${previous?.version ?? '未初始化'} -> ${version}；原状态备份：${backup}`);
} else throw Error('用法：baseline|status|package|confirm');
