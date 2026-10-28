import { dataRoot } from './data-paths.mjs';
import { assertResourceWritable } from './resource-format.mjs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = dataRoot;
assertResourceWritable(root);
const summariesFile = path.join(root, 'content/case-summaries.ts');
try { await readFile(summariesFile, 'utf8'); }
catch (error) {
  if (error.code !== 'ENOENT') throw error;
  const { read, serializeCaseSummaries } = await import('../tools/content-editor/adapter.mjs');
  assertResourceWritable(root);
  await writeFile(path.join(process.cwd(), 'content/case-summaries.ts'), serializeCaseSummaries((await read()).data.cases));
}
const source = await readFile(summariesFile, 'utf8').catch(async (error) => {
  if (error.code !== 'ENOENT') throw error;
  return readFile(path.join(process.cwd(), 'content/case-summaries.ts'), 'utf8');
});
const declaration = 'export const caseSummaries: CaseSummary[] = ';
const start = source.indexOf(declaration);
if (start < 0) throw new Error('Cannot find generated case summaries');
const valuesStart = start + declaration.length;
const valuesEnd = source.lastIndexOf(';');
if (valuesEnd < 0) throw new Error('Cannot read generated case summaries');
const cases = JSON.parse(source.slice(valuesStart, valuesEnd));
const visible = cases.filter((item) => item.visible && item.coverImage);
const featured = visible.filter((item) => item.featured);
const homeCases = (featured.length ? featured : visible).slice(0, 3).map(({ id, title, vehicle, coverImage }) => ({ id, title, vehicle, coverImage }));

assertResourceWritable(root);
await writeFile(path.join(process.cwd(), 'content/home-case-summaries.ts'),
  `// Generated from content/case-summaries.ts before dev/build.\nexport const homeCaseSummaries: { id: string; title: string; vehicle: string; coverImage: string }[] = ${JSON.stringify(homeCases, null, 2)};\n`);
console.log(`PASS: prepared ${homeCases.length} home case summaries`);
