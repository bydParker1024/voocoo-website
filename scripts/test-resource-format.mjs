import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile, readdir, stat, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { startEditor } from '../tools/content-editor/server.mjs';
import { read, save } from '../tools/content-editor/adapter.mjs';
import { assertResourceWritable, inspectResourceFormat } from './resource-format.mjs';

const root = process.env.WEIKA_DATA_ROOT;
assert(root?.includes('b1-test-'), 'Refuse to test outside a marked fixture');
const marker = path.join(root, '.weika/resource-format.json');
const format = version => JSON.stringify({ kind: 'weika-customer-resources', formatVersion: version });
async function digestTree() {
  const result = {};
  async function walk(dir, prefix = '') {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      const rel = path.join(prefix, item.name);
      if (rel === path.join('.weika', 'resource-format.json')) continue;
      if (item.isDirectory()) await walk(path.join(dir, item.name), rel);
      else result[rel] = createHash('sha256').update(await readFile(path.join(dir, item.name))).digest('hex');
    }
  }
  await walk(root);
  return result;
}

assert.equal(inspectResourceFormat(root).state, 'legacy');
assertResourceWritable(root);
const server = await startEditor(0);
const base = `http://127.0.0.1:${server.address().port}`;
async function get() { return (await (await fetch(base + '/api/content')).json()); }
async function post(route, body, token) {
  const response = await fetch(base + '/api/' + route, { method: 'POST', headers: { 'content-type': 'application/json', 'x-editor-token': token }, body: JSON.stringify(body) });
  return { status: response.status, value: await response.json() };
}
try {
  let current = await get();
  assert.equal(current.success, true);
  const originalName = current.data.site.brandChinese;
  current.data.site.brandChinese = originalName + 'B1';
  let result = await post('save', { data: current.data, revision: current.revision }, current.token);
  assert.equal(result.status, 200, JSON.stringify(result.value));
  current = await get();
  assert.equal(current.data.site.brandChinese, originalName + 'B1');
  const added = { id: 'b1-test-case', title: 'B1 测试案例', vehicle: '', product: '', productId: '', brandId: '', model: '', date: '', constructionDate: '', description: '', images: [], previewImages: [], featured: false, visible: false, status: 'placeholder' };
  current.data.cases.push(added);
  result = await post('save', { data: current.data, revision: current.revision }, current.token);
  assert.equal(result.status, 200, JSON.stringify(result.value));
  current = await get();
  assert(current.data.cases.some(item => item.id === added.id));
  current.data.cases = current.data.cases.filter(item => item.id !== added.id);
  result = await post('save', { data: current.data, revision: current.revision }, current.token);
  assert.equal(result.status, 200, JSON.stringify(result.value));
  current = await get();
  const png = await readFile(path.join(root, 'public/favicon.png'));
  result = await post('upload', { name: 'b1-test-image', extension: 'png', bytes: png.toString('base64') }, current.token);
  assert.equal(result.status, 200, JSON.stringify(result.value));
  const uploaded = result.value.path;
  assert((await stat(path.join(root, 'public', uploaded.slice(1)))).isFile());
  await mkdir(path.dirname(marker));
  await writeFile(marker, format(1));
  assert.equal(inspectResourceFormat(root).state, 'supported');
  assert.equal((await (await fetch(base + '/api/health')).json()).resourceFormat.state, 'supported');
  current = await get();
  current.data.site.brandEnglish += 'B1';
  result = await post('save', { data: current.data, revision: current.revision }, current.token);
  assert.equal(result.status, 200, JSON.stringify(result.value));
  current = await get();
  result = await post('delete', { path: uploaded }, current.token);
  assert.equal(result.status, 200, JSON.stringify(result.value));
  await writeFile(marker, format(2));
  assert.equal(inspectResourceFormat(root).state, 'future');
  const before = await digestTree();
  for (const [route, body] of [['save', { data: current.data, revision: current.revision }], ['upload', { name: 'blocked-image', extension: 'png', bytes: png.toString('base64') }], ['upload-video', { name: 'blocked-video', extension: 'mp4', bytes: Buffer.from('xxxxftypisom').toString('base64') }], ['delete', { path: uploaded }], ['restore', { revision: current.revision }]]) {
    result = await post(route, body, current.token);
    assert.notEqual(result.status, 200, route);
    assert.match(JSON.stringify(result.value), /资源格式版本/);
    assert.deepEqual(await digestTree(), before, `${route} changed fixture`);
  }
  await assert.rejects(save(current.data, current.revision), /资源格式版本/);
  await writeFile(marker, format(1));
  const prior = await digestTree();
  await assert.rejects(save(current.data, current.revision, { beforeRename: () => writeFile(marker, format(2)) }), /资源格式版本/);
  assert.deepEqual(await digestTree(), prior, 'format switch during save changed fixture');
  for (const value of ['{broken', '{}', format(99), JSON.stringify({ kind: 'unknown', formatVersion: 1 })]) {
    await writeFile(marker, value);
    assert.equal(inspectResourceFormat(root).writable, false);
    assert.throws(() => assertResourceWritable(root));
    assert.deepEqual(await digestTree(), prior);
  }
  await rm(marker);
  assert.equal(inspectResourceFormat(root).state, 'invalid');
  assert.throws(() => assertResourceWritable(root), /版本描述文件缺失/);
  console.log('PASS: legacy/current save, case add/delete, image upload/delete, future/invalid refusal, concurrent format switch, unchanged hashes');
} finally {
  await new Promise(resolve => server.close(resolve));
}
