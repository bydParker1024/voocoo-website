// Read-only check: validate image references without saving content or fetching URLs.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { read, source, validate } from './adapter.mjs';

const original = await read();
const data = structuredClone(original.data);
const item = data.cases[0];
assert(item, 'At least one case is required for the asset validation check.');
for (const extension of ['jpg', 'jpeg', 'png', 'webp', 'avif']) {
  item.images = [`https://example.oss-cn-shanghai.aliyuncs.com/case.${extension}?x-oss-process=image/resize,w_1200`];
  item.previewImages = [...item.images];
  await validate(data, original.data);
}
for (const url of ['data:image/png;base64,aGVsbG8=', 'blob:https://example.com/image', 'javascript:alert(1)', 'https://user:password@example.com/a.jpg', 'http://example.com/a.jpg']) {
  item.images = [url];
  item.previewImages = [url];
  await assert.rejects(() => validate(data, original.data), undefined, `Must reject: ${url}`);
}
assert.equal(await readFile(source, 'utf8'), original.text, 'Formal content must remain unchanged.');
console.log('PASS: case HTTPS/OSS image formats accepted; inline/temporary/unsafe references rejected; content unchanged.');
