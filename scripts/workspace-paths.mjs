import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dataRoot, programRoot } from './data-paths.mjs';

const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
const base = path.join(local, 'VooCoo', 'Weika');
export const userDataRoot = base;
const digest = (value) => createHash('sha256').update(value.toLowerCase()).digest('hex').slice(0, 20);
const key = (value) => digest(path.resolve(value));
const ownerRoot = path.resolve(process.env.WEIKA_PROGRAM_ROOT || programRoot);
export const buildRoot = path.join(base, 'build-workspaces', digest(ownerRoot + '\0' + path.resolve(dataRoot)));
export const buildSource = path.join(buildRoot, 'source');
export const runtimeRoot = path.join(base, 'runtime', key(ownerRoot));
export const logRoot = path.join(base, 'logs', key(ownerRoot));

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(JSON.stringify({ buildRoot, buildSource, runtimeRoot, logRoot }));
}
