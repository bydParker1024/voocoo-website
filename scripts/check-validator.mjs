import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { validateRelease } from './validate-release.mjs';
const checks = path.resolve(import.meta.dirname, '../checks');
const temporary = await mkdtemp(path.join(checks, 'validator-'));
assert(temporary.startsWith(checks + path.sep));
try {
  await cp(path.resolve(import.meta.dirname, '../../weika-website-release'), temporary, { recursive: true });
  const file = path.join(temporary, 'index.html');
  const html = await readFile(file, 'utf8');
  for (const [name, change] of [
    ['missing HTML image', html.replace('</body>', '<img src="/assets/missing.png" alt=""></body>')],
    ['case mismatch', html.replace('/assets/hero.png', '/assets/HERO.png')],
    ['missing CSS background', html.replace('</body>', '<div style="background:url(/assets/missing.webp)"></div></body>')],
    ['development URL', html.replace('</body>', '<img src="http://localhost/a.png" alt=""></body>')],
    ['extra H1', html.replace('</body>', '<h1>Extra</h1></body>')],
    ['noindex', html.replace('</head>', '<meta name="robots" content="noindex"></head>')],
  ]) {
    await writeFile(file, change);
    await assert.rejects(validateRelease(temporary), /Release validation failed/, name);
  }
  await writeFile(file, html);
  const js = path.join(temporary, 'negative.js');
  await writeFile(js, 'import "./missing-chunk.js";');
  await assert.rejects(validateRelease(temporary), /missing-chunk/);
  await rm(js);
  await writeFile(path.join(temporary, '.env'), 'SECRET=test');
  await assert.rejects(validateRelease(temporary), /Private\/development/);
  await rm(path.join(temporary, '.env'));
  const editorFile = path.join(temporary, 'editor.js');
  await writeFile(editorFile, '/* local editor must not ship */');
  await assert.rejects(validateRelease(temporary), /Private\/development/);
  await rm(editorFile);
  const leaked = path.join(temporary, 'leaked.js');
  await writeFile(leaked, 'fetch("/api/save", {headers:{"x-editor-token":"test"}})');
  await assert.rejects(validateRelease(temporary), /Editor code leaked/);
  await rm(leaked);
  await writeFile(path.join(temporary, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  await assert.rejects(validateRelease(temporary), /robots.txt blocks/);
  console.log('PASS: eleven negative cases rejected (original nine plus editor file and editor API leakage).');
} finally { await rm(temporary, { recursive: true, force: true }); }
