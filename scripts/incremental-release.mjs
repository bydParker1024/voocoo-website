import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { cp, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..', 'weika-website-release');
const stateDir = path.join(root, 'release-state');
const stateFile = path.join(stateDir, 'deployed.json');
const validVersion = v => /^v?[0-9]+(?:\.[0-9]+)*(?:-[a-z0-9]+)?$/i.test(v) && v.length <= 60;
const safePath = p => typeof p === 'string' && p.length > 0 && !p.includes('\\') && !p.includes(':') && !p.startsWith('/') && p.split('/').every(s => s && s !== '.' && s !== '..');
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
  if (answer !== `服务器确实运行${version}`) throw Error(`需明确确认：服务器确实运行${version}`);
  const m = await manifest(source, version);
  await save(path.join(stateDir, `${version}.json`), m);
  await saveState({ version, manifestSha256: await sha(path.join(stateDir, `${version}.json`)) });
  console.log(`基准已建立：${version}，${Object.keys(m.files).length} 个文件`);
} else if (command === 'status') {
  const state = await read(stateFile);
  console.log(`已确认部署版本：${state.version}`);
} else if (command === 'package') {
  if (!validVersion(version)) throw Error('版本号无效');
  const source = path.resolve(process.argv[4]);
  const state = await read(stateFile);
  if (!validVersion(state.version) || version === state.version) throw Error('版本号或基准无效');
  const baseFile = path.join(stateDir, `${state.version}.json`);
  if (await sha(baseFile) !== state.manifestSha256) throw Error('已部署基准 Manifest 校验失败');
  const old = await read(baseFile); check(old);
  const next = await manifest(source, version);
  const target = path.join(root, `${version}-update`);
  try { await stat(target); throw Error(`更新版本已存在：${target}`); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const added = [], changed = [], deleted = [];
  for (const [p, v] of Object.entries(next.files)) (old.files[p] ? (old.files[p].sha256 !== v.sha256 ? changed : null) : added)?.push(p);
  for (const p of Object.keys(old.files)) if (!next.files[p]) deleted.push(p);
  const update = { format: 1, from: state.version, to: version, baseManifestSha256: state.manifestSha256, added, changed, deleted, files: Object.fromEntries([...added, ...changed].map(p => [p, next.files[p]])), targetManifest: next };
  const stage = `${target}.staging`;
  await mkdir(path.join(stage, 'payload'), { recursive: true });
  try {
    for (const p of [...added, ...changed]) { const dest = path.join(stage, 'payload', ...p.split('/')); await mkdir(path.dirname(dest), { recursive: true }); await cp(path.join(source, ...p.split('/')), dest); }
    await save(path.join(stage, 'update.json'), update);
    await save(path.join(target, 'update.json'), update);
    await save(path.join(target, 'manifest.json'), next);
    const bytes = [...added, ...changed].reduce((n, p) => n + next.files[p].size, 0);
    const report = `从 ${state.version} 更新到 ${version}\n新增 ${added.length}，修改 ${changed.length}，删除 ${deleted.length}\n上传数据约 ${(bytes / 1048576).toFixed(2)} MiB\nZIP 内含 payload 和 update.json。部署前请核对服务器当前版本。\n`;
    await writeFile(path.join(target, 'release-report.txt'), report);
    console.log(report);
  } catch (e) { throw e; }
} else if (command === 'confirm') {
  if (!validVersion(version)) throw Error('版本号无效');
  const state = await read(stateFile);
  const update = await read(path.join(root, `${version}-update`, 'update.json'));
  if (update.to !== version || state.version !== update.from || await sha(path.join(stateDir, `${state.version}.json`)) !== state.manifestSha256 || update.baseManifestSha256 !== state.manifestSha256) throw Error('本地已部署基准或更新包来源不一致');
  await stat(path.join(root, `${version}-update`, `${version}-update.zip`));
  const answer = process.argv[4];
  if (answer !== `服务器已验证${version}`) throw Error(`需明确确认：服务器已验证${version}`);
  const m = update.targetManifest; check(m);
  const file = path.join(stateDir, `${version}.json`);
  try { await stat(file); throw Error('该版本 Manifest 已存在，拒绝覆盖'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  await save(file, m);
  try { await saveState({ version, manifestSha256: await sha(file) }); }
  catch (error) { await rm(file, { force: true }); throw error; }
  console.log(`已确认部署版本：${version}`);
} else throw Error('用法：baseline|status|package|confirm');
