import path from 'node:path';
import { existsSync, lstatSync, readFileSync, statSync } from 'node:fs';

export const FORMAT_FILE = '.weika/resource-format.json';
export const FORMAT_KIND = 'weika-customer-resources';
export const FORMAT_VERSION = 1;
const required = { site: 'object', company: 'object', home: 'object', products: 'array', cases: 'array', stores: 'array', seo: 'object' };

function legacyShape(root) {
  if (existsSync(path.join(root, '.weika-incomplete'))) throw Error('资源目录初始化或迁移尚未完成');
  for (const name of ['content/site-data.ts', 'public/robots.txt', 'public/sitemap.xml']) {
    if (!statSync(path.join(root, name)).isFile()) throw Error(`缺少必要文件：${name}`);
  }
  if (!statSync(path.join(root, 'public/assets')).isDirectory()) throw Error('缺少资源目录：public/assets');
  const source = readFileSync(path.join(root, 'content/site-data.ts'), 'utf8');
  for (const [name, type] of Object.entries(required)) {
    const match = new RegExp(`export const ${name}\\s*:[^=]*=\\s*`).exec(source);
    if (!match) throw Error(`内容缺少 ${name}`);
    const start = match.index + match[0].length;
    const opening = source[start], closing = opening === '[' ? ']' : opening === '{' ? '}' : null;
    if (!closing) throw Error(`内容 ${name} 格式无效`);
    let depth = 0, quoted = false, escaped = false, end = -1;
    for (let i = start; i < source.length; i++) {
      const c = source[i];
      if (quoted) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === '"') quoted = false; }
      else if (c === '"') quoted = true;
      else if (c === opening) depth++;
      else if (c === closing && --depth === 0) { end = i + 1; break; }
    }
    if (end < 0) throw Error(`内容 ${name} 不完整`);
    const value = JSON.parse(source.slice(start, end));
    if ((type === 'array' ? Array.isArray(value) : value !== null && typeof value === 'object' && !Array.isArray(value)) === false) throw Error(`内容 ${name} 类型错误`);
  }
}

export function inspectResourceFormat(root) {
  try {
    legacyShape(root);
    const system = path.join(root, '.weika');
    let systemEntry;
    try { systemEntry = lstatSync(system); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (systemEntry && !systemEntry.isDirectory()) throw Error('资源系统目录类型无效');
    const file = path.join(root, FORMAT_FILE);
    let marker;
    try { marker = lstatSync(file); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (!marker) {
      if (systemEntry) throw Error('资源系统目录存在，但版本描述文件缺失');
      return { state: 'legacy', version: 1, writable: true };
    }
    if (!marker.isFile()) throw Error('版本描述文件类型无效');
    const value = JSON.parse(readFileSync(file, 'utf8'));
    if (!value || Array.isArray(value) || value.kind !== FORMAT_KIND || !Number.isSafeInteger(value.formatVersion) || value.formatVersion < 1 || Object.keys(value).some(key => !['kind', 'formatVersion'].includes(key))) throw Error('版本描述文件字段无效');
    if (value.formatVersion !== FORMAT_VERSION) return { state: value.formatVersion > FORMAT_VERSION ? 'future' : 'migration-required', version: value.formatVersion, writable: false, reason: `资源格式版本 ${value.formatVersion} 与本软件支持的版本 ${FORMAT_VERSION} 不兼容` };
    return { state: 'supported', version: value.formatVersion, writable: true };
  } catch (error) {
    return { state: 'invalid', writable: false, reason: `资源目录或版本描述文件无效：${error.message}` };
  }
}

export function assertResourceWritable(root) {
  const status = inspectResourceFormat(root);
  if (!status.writable) throw Error(`${status.reason}。为保护数据，已禁止修改；请使用兼容的软件版本或检查资源目录。`);
  return status;
}
