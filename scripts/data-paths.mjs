import path from 'node:path';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { inspectResourceFormat } from './resource-format.mjs';
export const programRoot = path.resolve(import.meta.dirname, '..');
export const configFile = path.join(process.env.APPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Roaming'), 'VooCoo', 'Weika', 'customer-data.json');
const override = process.env.WEIKA_DATA_ROOT?.trim();
let configured = override;
if (!configured) {
  if (!existsSync(configFile)) throw Error(`尚未选择客户数据目录；请在唯卡网页管理器中设置。配置文件：${configFile}`);
  let saved;
  try { saved = JSON.parse(readFileSync(configFile, 'utf8')); }
  catch (error) { throw Error(`客户数据目录配置无法读取：${configFile}（${error.message}）`); }
  if (saved?.version !== 1 || typeof saved.dataRoot !== 'string' || !saved.dataRoot.trim()) throw Error(`客户数据目录配置格式无效：${configFile}`);
  configured = saved.dataRoot;
}
if (!path.isAbsolute(configured)) throw Error(`客户数据目录必须是绝对路径：${configured}`);
export const dataRoot = path.resolve(configured);
if (existsSync(path.join(dataRoot, '.weika-incomplete'))) throw Error(`客户数据目录尚未完成初始化或迁移：${dataRoot}`);
for (const relative of ['content/site-data.ts', 'public/robots.txt', 'public/sitemap.xml', 'public/assets']) {
  const target = path.join(dataRoot, relative);
  try { if (relative === 'public/assets' ? !statSync(target).isDirectory() : !statSync(target).isFile()) throw Error('类型错误'); }
  catch { throw Error(`客户数据目录不完整或不可访问：${target}；不会回退到程序目录`); }
}
const resourceFormat = inspectResourceFormat(dataRoot);
if (!resourceFormat.writable) throw Error(`${resourceFormat.reason}。为保护数据，已禁止使用此资源目录；请使用兼容的软件版本或检查资源目录。`);
export const publicRoot = path.join(dataRoot, 'public');
