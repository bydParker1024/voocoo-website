import { readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const imagePattern = /\.(?:jpe?g|png)$/i;
async function files(dir, output = []) { for (const entry of await readdir(dir, { withFileTypes: true })) { const file = path.join(dir, entry.name); if (entry.isDirectory()) await files(file, output); else output.push(file); } return output; }
export async function optimizeReleaseImages(root) {
  const all = await files(root); const replacements = new Map(); let before = 0; let after = 0;
  for (const image of all.filter((file) => imagePattern.test(file))) { const source = await stat(image); before += source.size; const target = image.replace(imagePattern, '.webp'); await sharp(image).rotate().resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 82, effort: 4 }).toFile(target); after += (await stat(target)).size; replacements.set(path.relative(root, image).replaceAll('\\', '/'), path.relative(root, target).replaceAll('\\', '/')); await rm(image); }
  for (const file of all.filter((file) => /\.(?:html|css|js|json|rsc)$/i.test(file))) { let text = await readFile(file, 'utf8'); const original = text; for (const [from, to] of replacements) text = text.replaceAll(from, to); if (text !== original) await writeFile(file, text); }
  console.log(`PASS: Release images converted to WebP: ${replacements.size} files, ${(before / 1048576).toFixed(2)} MiB -> ${(after / 1048576).toFixed(2)} MiB.`);
}
