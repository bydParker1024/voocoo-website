import path from 'node:path';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dataRoot, programRoot } from './data-paths.mjs';

const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
const base = path.join(local, 'VooCoo', 'Weika');
export const userDataRoot = base;
const digest = (value) => createHash('sha256').update(value.toLowerCase()).digest('hex').slice(0, 20);
const key = (value) => digest(path.resolve(value));
const ownerRoot = path.resolve(process.env.WEIKA_PROGRAM_ROOT || programRoot);
export const buildRoot = path.join(base, 'build-workspaces', digest(ownerRoot + '\0' + path.resolve(dataRoot)));
export const buildSource = path.join(buildRoot, 'source');
export const revisionFile = path.join(buildSource, '.built-content-sha256');
export async function contentDigest() {
  const hash = createHash('sha256');
  for (const name of ['site-data.ts', 'case-summaries.ts']) {
    const bytes = await readFile(path.join(dataRoot, 'content', name)).catch(error => {
      if (name === 'case-summaries.ts' && error.code === 'ENOENT') return Buffer.alloc(0);
      throw error;
    });
    hash.update(String(bytes.length) + ':').update(bytes);
  }
  return hash.digest('hex');
}
export async function verifyBuiltContent() {
  if (await readFile(revisionFile, 'utf8').catch(() => '') !== await contentDigest())
    throw Error('当前内容与构建版本不一致，请保存后重新生成网站。');
}
export const runtimeRoot = path.join(base, 'runtime', key(ownerRoot));
export const logRoot = path.join(base, 'logs', key(ownerRoot));

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(JSON.stringify({ buildRoot, buildSource, runtimeRoot, logRoot }));
}
