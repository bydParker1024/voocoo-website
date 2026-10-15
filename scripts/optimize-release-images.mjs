import { readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const imagePattern = /\.(?:jpe?g|png|webp|avif)$/i;
const derivedPattern = /\.(?:preview|gallery|gallery-1280)\.(?:jpe?g|png|webp|avif)$/i;
const previewPattern = /\.preview\.(?:jpe?g|png|webp|avif)$/i;
async function files(dir, output = []) { for (const entry of await readdir(dir, { withFileTypes: true })) { const file = path.join(dir, entry.name); if (entry.isDirectory()) await files(file, output); else output.push(file); } return output; }
export async function optimizeReleaseImages(root) {
  const all = await files(root); const replacements = new Map(); let before = 0; let after = 0;
  for (const image of all.filter((file) => imagePattern.test(file) && !derivedPattern.test(file))) {
    const source = await stat(image); const target = image.replace(imagePattern, '.webp'); const temporary = `${target}.optimized`;
    before += source.size;
    try {
      await sharp(await readFile(image)).rotate().resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 82, effort: 4 }).toFile(temporary);
      if (target === image) await rm(image);
      await rename(temporary, target);
      if (target !== image) { replacements.set(path.relative(root, image).replaceAll('\\', '/'), path.relative(root, target).replaceAll('\\', '/')); await rm(image); }
      after += (await stat(target)).size;
    } catch (error) { await rm(temporary, { force: true }); throw error; }
  }
  for (const image of all.filter((file) => derivedPattern.test(file) && !/\.webp$/i.test(file))) {
    const target = image.replace(imagePattern, '.webp');
    const pipeline = sharp(image).rotate();
    if (previewPattern.test(image)) pipeline.resize({ width: 720, withoutEnlargement: true });
    await pipeline.webp({ quality: previewPattern.test(image) ? 78 : 82, effort: 4 }).toFile(target);
    replacements.set(path.relative(root, image).replaceAll('\\', '/'), path.relative(root, target).replaceAll('\\', '/'));
    await rm(image);
  }
  for (const file of all.filter((file) => /\.(?:html|css|js|json|rsc)$/i.test(file))) {
    let text = await readFile(file, 'utf8'); const original = text;
    for (const [from, to] of replacements) {
      const escaped = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      text = text.replace(new RegExp(`(?<![A-Za-z0-9.:/-])(/?)${escaped}`, 'g'), (_, slash) => slash + to);
    }
    if (text !== original) await writeFile(file, text);
  }
  console.log(`PASS: Release full images converted to WebP: ${replacements.size} path replacements, ${(before / 1048576).toFixed(2)} MiB -> ${(after / 1048576).toFixed(2)} MiB.`);
}
