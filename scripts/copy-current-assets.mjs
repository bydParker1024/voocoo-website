import { cp, mkdir, readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { dataRoot, publicRoot, programRoot } from './data-paths.mjs';

async function textFiles(folder, output = []) {
  for (const entry of await readdir(folder, { withFileTypes: true }).catch((error) => { if (error.code === 'ENOENT') return []; throw error; })) {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) await textFiles(file, output);
    else if (/\.(?:ts|tsx|js|jsx)$/.test(entry.name)) output.push(file);
  }
  return output;
}

export async function copyCurrentAssets(target) {
  const entries = await readdir(publicRoot, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isFile() && !entry.name.startsWith('.')) await cp(path.join(publicRoot, entry.name), path.join(target, entry.name));
  }
  // Older customer packs predate the footer icon. Keep any customer-provided copy.
  const icon = 'police-record.svg';
  if (!entries.some(entry => entry.isFile() && entry.name === icon)) {
    await cp(path.join(programRoot, 'public', icon), path.join(target, icon));
  }
  const refs = new Set();
  const files = [
    path.join(dataRoot, 'content/site-data.ts'),
    path.join(dataRoot, 'content/case-summaries.ts'),
    ...await textFiles(path.join(programRoot, 'app')),
    ...await textFiles(path.join(programRoot, 'components')),
    ...await textFiles(path.join(programRoot, 'lib')),
    ...await textFiles(path.join(programRoot, 'hooks')),
  ];
  for (const file of files) {
    const text = await readFile(file, 'utf8').catch((error) => { if (error.code === 'ENOENT' && file.endsWith('case-summaries.ts')) return ''; throw error; });
    for (const [, name] of text.matchAll(/\/assets\/([^"'`\s<>?#)]+)/g)) {
      const rel = `assets/${name}`;
      if (!/\.(?:png|jpe?g|webp|avif|svg|gif|ico|woff2?|ttf|mp4|webm)$/i.test(rel) || rel.split('/').includes('..') || rel.includes('\\')) continue;
      refs.add(rel);
    }
  }
  for (const rel of refs) {
    const source = path.join(publicRoot, rel);
    const info = await stat(source).catch((error) => { if (error.code === 'ENOENT') throw Error(`当前内容引用的素材不存在：/${rel}`); throw error; });
    if (!info.isFile()) throw Error(`素材不是文件：/${rel}`);
    const destination = path.join(target, rel);
    await mkdir(path.dirname(destination), { recursive: true });
    await cp(source, destination);
  }
  return refs.size;
}
