import { readFile, mkdir, realpath, writeFile, rm, rename } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { isDeepStrictEqual as equal } from 'node:util';
import { zipSync, unzipSync } from 'fflate';
import { project, backups, assetFile, revision, save } from './adapter.mjs';

const baseFile = path.join(backups, 'exchange-base.json');
const media = /^\/assets\/(?:content\/[a-z0-9_-]+\.(?:png|jpe?g|avif|webp)|videos\/[a-z0-9_-]+\.(?:mp4|webm))$/i;
const max = 140 * 1024 ** 2;
const digest = value => revision(JSON.stringify(value) ?? 'absent');
const names = { site:'站点', company:'公司', home:'首页', productSeries:'系列', carBrands:'汽车品牌', products:'产品', cases:'案例', stores:'门店', brand:'品牌介绍', seo:'SEO', homeFeatures:'产品特点', description:'内容', title:'标题', warranty:'旧版质保', name:'名称', detailImages:'详情图片' };
const object = v => v && typeof v === 'object' && !Array.isArray(v);
const keyed = a => Array.isArray(a) && a.every(x => typeof x?.id === 'string') && new Set(a.map(x=>x.id)).size === a.length;
function inspect(value, refs = new Set(), depth = 0) {
  if (depth > 24) throw Error('数据嵌套过深');
  if (typeof value === 'string') {
    if (/^(?:[a-z]:[\\/]|\\\\|file:)/i.test(value)) throw Error('内容含本机路径，请移除后重试');
    if (value.startsWith('/assets/')) refs.add(value);
  } else if (value && typeof value === 'object') {
    for (const [k,v] of Object.entries(value)) {
      if (['__proto__','prototype','constructor'].includes(k)) throw Error('非法字段');
      inspect(v, refs, depth + 1);
    }
  }
  return refs;
}

// Use stable record IDs so a reorder cannot assign edits to another product.
function snapshot(data) {
  const hashes = {};
  function visit(v, key) {
    hashes[key] = digest(v);
    if (keyed(v)) {
      hashes[key+'/#'] = digest(v.map(x=>x.id));
      for (const item of v) visit(item,key+'/@'+encodeURIComponent(item.id));
    } else if (object(v)) for (const [k,x] of Object.entries(v)) visit(x,key+'/'+encodeURIComponent(k));
  }
  visit(data,'');
  return { hashes, assets:[...inspect(data)] };
}
export async function baseline(data, reset=false) {
  if (!reset) {
    try { return JSON.parse(await readFile(baseFile,'utf8')); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  const base = snapshot(data);
  await mkdir(backups,{recursive:true});
  await writeFile(baseFile+'.tmp',JSON.stringify(base));
  await rename(baseFile+'.tmp',baseFile);
  return base;
}
export async function pack(data, zip) {
  const refs = inspect(data);
  const base = await baseline(data);
  const files = { 'weika.json': Buffer.from(JSON.stringify({format:'weika-content',version:1,exportedAt:new Date().toISOString(),base:base.hashes,data},null,2)) };
  let size = files['weika.json'].length;
  if (!zip) return files['weika.json'];
  for (const url of refs) {
    if (!media.test(url) || base.assets.includes(url)) continue;
    const bytes = await readFile(await assetFile(url));
    size += bytes.length + 256;
    if (size > max) throw Error('增量包超过 140 MB，请改用 JSON 并另传素材');
    files[url.slice(1)] = bytes;
  }
  return zipSync(files,{level:0});
}
function unpack(bytes) {
  let files = {};
  if (bytes[0] === 80 && bytes[1] === 75) {
    let total = 0;
    const seen = new Set();
    files = unzipSync(bytes,{filter: f=>{
      if (seen.has(f.name) || (f.name !== 'weika.json' && !media.test('/'+f.name)) || f.compression !== 0 || f.size !== f.originalSize || (total+=f.size)>max) throw Error('无效增量包，请使用编辑器原始 ZIP');
      seen.add(f.name);
      return true;
    }});
    bytes = files['weika.json'];
  }
  const doc = JSON.parse(new TextDecoder().decode(bytes));
  if (doc.format!=='weika-content' || doc.version!==1 || !object(doc.data) || !object(doc.base)) throw Error('文件格式或版本不兼容');
  inspect(doc.data);
  return {doc,files};
}

export async function compare(current, bytes) {
  const {doc,files} = unpack(bytes);
  const data = structuredClone(current);
  if (!equal(Object.keys(data).sort(),Object.keys(doc.data).sort())) throw Error('网站栏目不匹配');
  const base = await baseline(current);
  const shared = base.hashes[''] === doc.base[''];
  const rows = [], operations = [];
  function add(key,label,a,b,apply) {
    const original = base.hashes[key] ?? digest(undefined);
    const status = !shared ? '基线不同' : digest(a)===original ? '客户修改' : digest(b)===original ? '仅本地修改' : '双方冲突';
    rows.push({label,status,kind:a===undefined?'新增':b===undefined?'删除':'修改',a,b});
    operations.push(apply);
  }
  function walk(a,b,key,label,set) {
    if (equal(a,b)) return;
    if (object(a) && object(b)) {
      for (const k of new Set([...Object.keys(a),...Object.keys(b)])) {
        walk(a[k],b[k],key+'/'+encodeURIComponent(k),[label,names[k]||k].filter(Boolean).join(' › '),()=>{ if (Object.hasOwn(b,k)) a[k]=b[k]; else delete a[k]; });
      }
    } else if (keyed(a) && keyed(b)) {
      const left = new Map(a.map(x=>[x.id,x])), right = new Map(b.map(x=>[x.id,x]));
      for (const id of new Set([...left.keys(),...right.keys()])) {
        const x=left.get(id), y=right.get(id), item=y||x;
        walk(x,y,key+'/@'+encodeURIComponent(id),label+' › '+(item.name||item.title||id),()=>{
          if (!y) a.splice(a.indexOf(x),1);
          else a.push(y);
        });
      }
      const ids=b.map(x=>x.id);
      if (!equal(a.map(x=>x.id).filter(id=>right.has(id)).concat(ids.filter(id=>!left.has(id))),ids)) {
        add(key+'/#',label+' › 排序',a.map(x=>x.id),ids,()=>{
          const rank = new Map(ids.map((id,i)=>[id,i]));
          a.sort((x,y)=>(rank.get(x.id)??Infinity)-(rank.get(y.id)??Infinity));
        });
      }
    } else add(key,label,a,b,set);
  }
  walk(data,doc.data,'','',null);
  const missing=[], conflicts=[];
  for (const url of inspect(doc.data)) {
    const incoming=files[url.slice(1)];
    try {
      const file=await assetFile(url);
      if (incoming && !Buffer.from(incoming).equals(await readFile(file))) conflicts.push(url);
    } catch { if (!incoming) missing.push(url); }
  }
  return {rows,shared,missing,conflicts,async apply(indices,expected) {
    if (!Array.isArray(indices) || !indices.length || indices.some(i=>!Number.isInteger(i)||!operations[i])) throw Error('请选择有效差异');
    const selected=new Set(indices);
    operations.forEach((op,i)=>{if(selected.has(i)) op();});
    const created=[];
    try {
      for (const url of inspect(data)) {
        if (conflicts.includes(url)) throw Error('素材同名但内容不同，请先重命名后再导出：'+url);
        const bytes=files[url.slice(1)];
        if (!bytes) continue;
        if (!media.test(url) || !bytes.length || bytes.length > (/^\/assets\/videos\//.test(url)?50:20)*1024**2) throw Error('素材类型或大小无效');
        const ext=path.extname(url).slice(1).toLowerCase();
        if (ext==='mp4' || ext==='webm') {
          const valid=ext==='mp4' ? Buffer.from(bytes.subarray(4,8)).toString()==='ftyp' : Buffer.from(bytes.subarray(0,4)).toString('hex')==='1a45dfa3';
          if(!valid) throw Error('视频格式不匹配');
        } else {
          const meta=await sharp(bytes).metadata();
          if(meta.format!==({jpg:'jpeg',avif:'heif'}[ext]||ext)) throw Error('图片格式不匹配');
        }
        const target=path.join(project,'public',url);
        const dir=path.dirname(target);
        await mkdir(dir,{recursive:true});
        if (!(await realpath(dir)).startsWith(await realpath(path.join(project,'public/assets'))+path.sep)) throw Error('素材路径越界');
        try {
          await writeFile(target,bytes,{flag:'wx'});
          created.push(target);
        } catch(e) {
          if (e.code!=='EEXIST' || !Buffer.from(bytes).equals(await readFile(target))) throw e;
        }
      }
      return await save(data,expected);
    } catch(e) {
      await Promise.all(created.map(file=>rm(file,{force:true})));
      throw e;
    }
  }};
}
