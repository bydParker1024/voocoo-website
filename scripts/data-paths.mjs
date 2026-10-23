import path from 'node:path';
import { existsSync } from 'node:fs';
export const programRoot = path.resolve(import.meta.dirname, '..');
const configured = process.env.WEIKA_DATA_ROOT;
if (configured && !path.isAbsolute(configured)) throw Error('WEIKA_DATA_ROOT 必须是绝对路径');
export const dataRoot = configured ? path.resolve(configured) : programRoot;
if (configured && !existsSync(path.join(dataRoot, 'content/site-data.ts'))) throw Error('客户数据目录缺少 content/site-data.ts；不会自动初始化');
export const publicRoot = path.join(dataRoot, 'public');
