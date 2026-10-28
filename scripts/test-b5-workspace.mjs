import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, lstat, stat, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const temp = await mkdtemp(path.join(os.tmpdir(), 'weika-b5-test-'));
const source = path.resolve(import.meta.dirname, '..');
const makeResource = async (name) => {
  const root = path.join(temp, name);
  await mkdir(path.join(root, 'content'), { recursive: true });
  await mkdir(path.join(root, 'public/assets/content'), { recursive: true });
  const cases = name === 'A' ? '[{"images":["/assets/content/picture.png"]}]' : '[]';
  await writeFile(path.join(root, 'content/site-data.ts'), ['site','company','home','products','cases','stores','seo'].map((key) => `export const ${key}: any = ${key === 'cases' ? cases : ['products','stores'].includes(key) ? '[]' : '{}'};`).join('\n'));
  if (name === 'A') await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#123456' } }).png().toFile(path.join(root, 'public/assets/content/picture.png'));
  await writeFile(path.join(root, 'public/robots.txt'), 'User-agent: *\n');
  await writeFile(path.join(root, 'public/sitemap.xml'), '<urlset/>');
  return root;
};
try {
  const a = await makeResource('A');
  const b = await makeResource('B');
  const env = (root) => ({ ...process.env, WEIKA_DATA_ROOT: root, LOCALAPPDATA: path.join(temp, 'local'), APPDATA: path.join(temp, 'appdata') });
  const paths = (root) => JSON.parse(spawnSync(process.execPath, ['scripts/workspace-paths.mjs'], { cwd: source, env: env(root), encoding: 'utf8' }).stdout);
  const aPaths = paths(a), bPaths = paths(b);
  assert.notEqual(aPaths.buildRoot, bPaths.buildRoot);
  assert.ok(!aPaths.buildRoot.startsWith(source) && !aPaths.buildRoot.startsWith(a));
  const prepared = spawnSync(process.execPath, ['scripts/prepare-build-workspace.mjs'], { cwd: source, env: env(a), encoding: 'utf8' });
  assert.equal(prepared.status, 0, prepared.stderr);
  assert.equal(prepared.stdout, aPaths.buildSource);
  assert.ok((await stat(path.join(aPaths.buildSource, 'node_modules'))).isDirectory());
  assert.ok((await lstat(path.join(aPaths.buildSource, 'node_modules/vinext'))).isSymbolicLink());
  await assert.rejects(stat(path.join(aPaths.buildSource, 'public')));
  await stat(path.join(aPaths.buildSource, 'vite.config.ts'));
  const image = path.join(aPaths.buildRoot, 'generated-assets/picture.gallery.webp');
  const processEnv = { ...env(a), WEIKA_PROGRAM_ROOT: source };
  const generated = spawnSync(process.execPath, ['scripts/prepare-case-gallery.mjs'], { cwd: aPaths.buildSource, env: processEnv, encoding: 'utf8' });
  assert.equal(generated.status, 0, generated.stderr);
  const first = await stat(image);
  const repeated = spawnSync(process.execPath, ['scripts/prepare-case-gallery.mjs'], { cwd: aPaths.buildSource, env: processEnv, encoding: 'utf8' });
  assert.equal(repeated.status, 0, repeated.stderr);
  assert.equal((await stat(image)).mtimeMs, first.mtimeMs);
  await assert.rejects(stat(path.join(a, 'public/assets/content/picture.gallery.webp')));
  console.log('PASS: separate workspaces, no customer asset copy, generated gallery cache outside resources');
} finally {
  await rm(temp, { recursive: true, force: true });
}
