import { publicRoot } from './data-paths.mjs';
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const assets = path.join(publicRoot, 'assets/content');
const files = (await readdir(assets)).filter((name) => /^home-hero-slides-\d+-(?:desktop|mobile)-image\.jpg$/.test(name));
const widths = [480, 768, 1280, 1920];

await mkdir(assets, { recursive: true });
for (const name of files) {
  const source = path.join(assets, name);
  const metadata = await sharp(source).metadata();
  for (const width of widths.filter((value) => value < metadata.width)) {
    await sharp(source).rotate().resize({ width, withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(assets, name.replace('.jpg', `-${width}w.jpg`)));
  }
}
console.log(`PASS: generated responsive variants for ${files.length} Hero images.`);
