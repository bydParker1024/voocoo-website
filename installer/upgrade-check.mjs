import { existsSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { inspectResourceFormat } from './resource-format.mjs';

const read = file => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const current = read(path.join(import.meta.dirname, 'manager-version.json'));
const [target, config, previous, mode] = process.argv.slice(2);
const dir = path.resolve(target);
const result = path.join(import.meta.dirname, 'upgrade-status.txt');
function report(lines) {
  writeFileSync(result, '\uFEFF'+lines.map(v=>String(v).replace(/[\r\n]/g,' ')).join('\r\n'), 'utf8');
}
function version(text) {
  const match = /^v?(\d+)\.(\d+)(?:\.(\d+))?$/i.exec(text);
  if (!match) throw Error('无法识别版本号：'+text);
  return match[3] === undefined ? [+match[1],0,+match[2]] : match.slice(1).map(Number);
}
function compare(a,b) {
  const x=version(a), y=version(b);
  return x[0]-y[0] || x[1]-y[1] || x[2]-y[2];
}
function contains(parent, child) {
  const rel=path.relative(parent,child);
  return !rel || (!path.isAbsolute(rel) && rel!=='..' && !rel.startsWith('..'+path.sep));
}
function inspect() {
  const files = ['启动唯卡网站管理.vbs','scripts/release-manager-gui.py','runtime/node/node.exe','runtime/python/pythonw.exe','runtime-components.json'];
  const installed = files.every(name=>existsSync(path.join(dir,name)));
  if (!installed && mode==='upgrade') throw Error('请选择原管理器安装目录，里面应有启动脚本、scripts 和 runtime。');
  if (!installed && existsSync(dir) && readdirSync(dir).length) throw Error('首次安装请选择空目录，不能覆盖其他程序或网站资源。');
  let old=previous;
  if (installed) {
    const info=path.join(dir,'scripts/manager-version.json');
    const legacy=readFileSync(path.join(dir,'scripts/release-manager-gui.py'),'utf8');
    const detected=existsSync(info) ? read(info).version : /APP_DISPLAY_VERSION\s*=\s*['"](v[\d.]+)['"]/.exec(legacy)?.[1];
    if (detected && (!old || compare(detected,old)>0)) old=detected;
    if (!old) throw Error('无法确认原程序版本，请检查安装位置。');
    if (compare(old,current.version)>0) throw Error('当前安装版本 '+old+' 较新，已阻止降级。');
  }
  let resource='尚未关联，启动管理器后可选择网站资源目录。';
  const override=process.env.WEIKA_DATA_ROOT?.trim();
  if (override || existsSync(config)) {
    const saved=override ? {version:1,dataRoot:override} : read(config);
    if (saved.version!==1 || typeof saved.dataRoot!=='string' || !path.isAbsolute(saved.dataRoot)) throw Error('资源配置无效，请先在原管理器重新选择目录。');
    if (!existsSync(saved.dataRoot)) throw Error('找不到网站资源：'+saved.dataRoot+'。请接回磁盘或在管理器中重新选择目录。');
    const root=realpathSync(saved.dataRoot);
    const dest=existsSync(dir)?realpathSync(dir):dir;
    if (contains(dest,root)||contains(root,dest)) throw Error('安装目录和网站资源目录不能相同或互相包含。');
    const status=inspectResourceFormat(root);
    if (!status.writable) throw Error(status.reason);
    resource=root+'（格式 v'+status.version+'，已通过检查）';
  }
  const action=!installed?'首次安装':compare(old,current.version)===0?'修复安装':'升级';
  report([action,old||'未安装',current.display,resource,...current.changes]);
}
try { inspect(); }
catch (error) { report([error.message]); process.exitCode=1; }
