import { cp, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { assertResourceWritable } from './resource-format.mjs';
const [source, destination] = process.argv.slice(2).map(p => path.resolve(p));
if (!source || !destination || source === destination) throw Error('Specify distinct source and new destination');
assertResourceWritable(source);
await mkdir(destination); // Never overwrite an existing dataset.
async function inventory(root, prefix = '', result = {}) {
  for (const e of await readdir(path.join(root, prefix), { withFileTypes: true })) {
    const rel = path.join(prefix, e.name);
    if (e.isSymbolicLink()) throw Error('Links are not supported: ' + rel);
    if (e.isDirectory()) await inventory(root, rel, result);
    else result[rel] = createHash('sha256').update(await readFile(path.join(root, rel))).digest('hex');
  }
  return result;
}
for (const folder of ['content', 'public']) {
  const before = await inventory(path.join(source, folder));
  await cp(path.join(source, folder), path.join(destination, folder), { recursive: true, errorOnExist: true, force: false });
  const after = await inventory(path.join(destination, folder));
  const unchanged = await inventory(path.join(source, folder));
  if (JSON.stringify(before) !== JSON.stringify(after) || JSON.stringify(before) !== JSON.stringify(unchanged)) throw Error('Copy verification failed: ' + folder);
  console.log(folder, Object.keys(before).length, 'files SHA-256 verified');
}
if (await stat(path.join(source, '.weika')).then(() => true).catch(error => { if (error.code === 'ENOENT') return false; throw error; })) {
  const before = await inventory(path.join(source, '.weika'));
  await cp(path.join(source, '.weika'), path.join(destination, '.weika'), { recursive: true, errorOnExist: true, force: false });
  const after = await inventory(path.join(destination, '.weika'));
  if (JSON.stringify(before) !== JSON.stringify(after)) throw Error('Copy verification failed: .weika');
}
