import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const temp = await mkdtemp(path.join(tmpdir(), 'weika-release-test-'));
try {
  const scriptDir = path.join(temp, 'project', 'scripts');
  const root = path.join(temp, 'weika-website-release');
  await mkdir(scriptDir, { recursive: true });
  await cp(new URL('./incremental-release.mjs', import.meta.url), path.join(scriptDir, 'incremental-release.mjs'));
  const script = path.join(scriptDir, 'incremental-release.mjs');
  const run = (...args) => {
    const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
    if (result.status !== 0) throw Error(result.stderr || result.stdout);
  };
  const reject = (...args) => {
    const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
    if (result.status === 0) throw Error(`Unexpected success: ${args.join(' ')}`);
  };
  const source = path.join(temp, 'v1.0');
  await mkdir(source);
  await writeFile(path.join(source, 'keep.jpg'), 'unchanged large image placeholder');
  await writeFile(path.join(source, 'old.html'), 'old');
  await writeFile(path.join(source, 'index.html'), 'home');
  run('reset', 'v1.0', '服务器确实运行v1.0', 'full', source);
  await rm(path.join(source, 'old.html'));
  await writeFile(path.join(source, 'new.html'), 'new');
  run('package', 'v1.1', source);
  const first = JSON.parse(await readFile(path.join(root, 'v1.1-update', 'update.json')));
  if (first.added.join() !== 'new.html' || first.deleted.join() !== 'old.html' || first.files['keep.jpg']) throw Error('First delta wrong');
  await writeFile(path.join(root, 'v1.1-update', 'v1.1-update.zip'), 'test placeholder');
  reject('confirm', 'v1.1', '服务器已验证v1.1');
  run('confirm', 'v1.1', '服务器已验证v1.1', root, '已清理v1.1待删除文件');
  await writeFile(path.join(source, 'new.html'), 'newer');
  const custom = path.join(temp, 'custom-updates');
  await mkdir(custom);
  run('package', 'v1.2', source, custom);
  const secondDir = path.join(custom, 'v1.2-update');
  const second = JSON.parse(await readFile(path.join(secondDir, 'update.json')));
  if (second.from !== 'v1.1' || second.changed.join() !== 'new.html' || second.files['keep.jpg'] || Object.keys(second.targetManifest.files).length !== 3) throw Error('Second delta wrong');
  await writeFile(path.join(secondDir, 'v1.2-update.zip'), 'test placeholder');
  const oldFull = path.join(temp, 'old-release', 'v1.0');
  await mkdir(oldFull, { recursive: true });
  await writeFile(path.join(oldFull, 'keep.jpg'), 'unchanged large image placeholder');
  await writeFile(path.join(oldFull, 'old.html'), 'old');
  await writeFile(path.join(oldFull, 'index.html'), 'home');
  run('reset', 'v1.0', '服务器确实运行v1.0', 'full', oldFull);
  const state = JSON.parse(await readFile(path.join(root, 'release-state', 'deployed.json')));
  if (state.version !== 'v1.0') throw Error('Full reset failed');
  reject('confirm', 'v1.2', '服务器已验证v1.2', custom);
  const correctManifest = await readFile(path.join(secondDir, 'manifest.json'));
  await writeFile(path.join(secondDir, 'manifest.json'), '{"format":0}');
  reject('reset', 'v1.2', '服务器确实运行v1.2', 'manifest', secondDir);
  await writeFile(path.join(secondDir, 'manifest.json'), correctManifest);
  reject('reset', 'v1.2', '服务器确实运行v1.2', 'manifest', secondDir);
  const v12Full = path.join(temp, 'v1.2');
  await cp(source, v12Full, { recursive: true });
  run('reset', 'v1.2', '服务器确实运行v1.2', 'full', v12Full);
  const finalState = JSON.parse(await readFile(path.join(root, 'release-state', 'deployed.json')));
  if (finalState.version !== 'v1.2') throw Error('Manifest reset failed');
  const backups = await (await import('node:fs/promises')).readdir(path.join(root, 'release-state', 'state-backups'));
  if (backups.length < 2) throw Error('State backups missing');
  // A case and image are added, another image changes, and a removed case file
  // appears only on the deletion list. Apply the staged overlay in a test tree.
  await mkdir(path.join(source, 'cases', 'new-case'), { recursive: true });
  await mkdir(path.join(source, 'assets', 'content'), { recursive: true });
  await writeFile(path.join(source, 'cases', 'new-case', 'index.html'), 'new case');
  await writeFile(path.join(source, 'assets', 'content', 'new-case.png'), 'new image');
  await writeFile(path.join(source, 'keep.jpg'), 'modified image');
  await rm(path.join(source, 'new.html'));
  run('package', 'v1.3', source);
  const third = JSON.parse(await readFile(path.join(root, 'v1.3-update', 'update.json')));
  if (third.added.sort().join() !== ['assets/content/new-case.png', 'cases/new-case/index.html'].sort().join()
      || third.changed.join() !== 'keep.jpg' || third.deleted.join() !== 'new.html') throw Error('Case and image delta wrong');
  const stage = path.join(root, 'v1.3-update.staging');
  const overlay = path.join(temp, 'overlay');
  await cp(v12Full, overlay, { recursive: true });
  await cp(stage, overlay, { recursive: true, force: true });
  for (const rel of third.deleted) await rm(path.join(overlay, rel));
  for (const [rel, expected] of Object.entries(third.targetManifest.files)) {
    const actual = await readFile(path.join(overlay, rel));
    const hash = (await import('node:crypto')).createHash('sha256').update(actual).digest('hex');
    if (hash !== expected.sha256) throw Error('Overlay mismatch: ' + rel);
  }
  if (await (await import('node:fs/promises')).stat(path.join(overlay, 'new.html')).catch(() => null)) throw Error('Deleted file remains');
  if ((await readFile(path.join(overlay, 'index.html'), 'utf8')) !== 'home') throw Error('Unrelated file changed');
  console.log('PASS: consecutive versions, custom output, full/manifest reset, incompatible confirm rejected, backups');
} finally {
  await rm(temp, { recursive: true, force: true });
}
