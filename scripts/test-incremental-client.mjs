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
  const source = path.join(temp, 'source');
  await mkdir(source);
  await writeFile(path.join(source, 'keep.jpg'), 'unchanged large image placeholder');
  await writeFile(path.join(source, 'old.html'), 'old');
  run('baseline', 'v1.0', '服务器确实运行v1.0', source);
  await rm(path.join(source, 'old.html'));
  await writeFile(path.join(source, 'new.html'), 'new');
  run('package', 'v1.1', source);
  const first = JSON.parse(await readFile(path.join(root, 'v1.1-update', 'update.json')));
  if (first.added.join() !== 'new.html' || first.deleted.join() !== 'old.html' || first.files['keep.jpg']) throw Error('First delta wrong');
  await writeFile(path.join(root, 'v1.1-update', 'v1.1-update.zip'), 'test placeholder');
  run('confirm', 'v1.1', '服务器已验证v1.1');
  await writeFile(path.join(source, 'new.html'), 'newer');
  run('package', 'v1.2', source);
  const second = JSON.parse(await readFile(path.join(root, 'v1.2-update', 'update.json')));
  if (second.from !== 'v1.1' || second.changed.join() !== 'new.html' || second.files['keep.jpg'] || Object.keys(second.targetManifest.files).length !== 2) throw Error('Second delta wrong');
  console.log('PASS: two consecutive versions, deletion, unchanged image, complete target manifests');
} finally {
  await rm(temp, { recursive: true, force: true });
}
