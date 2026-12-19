import { mkdtemp, mkdir, copyFile, writeFile, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { dataRoot } from '../../scripts/data-paths.mjs';
const root = await mkdtemp(path.join(os.tmpdir(),'weika-exchange-'));
try {
  for (const file of ['content/site-data.ts','public/robots.txt','public/sitemap.xml']) {
    await mkdir(path.dirname(path.join(root,file)),{recursive:true});
    await copyFile(path.join(dataRoot,file),path.join(root,file));
  }
  const text=await readFile(path.join(root,'content/site-data.ts'),'utf8');
  for(const [url] of text.matchAll(/\/assets\/[a-zA-Z0-9_./-]+/g)){
    if(url.includes('..')) throw Error('非法路径');
    const file=path.join(root,'public',url);
    await mkdir(path.dirname(file),{recursive:true});
    await writeFile(file,'test');
  }
  process.env.WEIKA_DATA_ROOT=root;
  // data-paths is already loaded in this process. Execute the test in a fresh process.
  const {execFileSync}=await import('node:child_process');
  execFileSync(process.execPath,['--input-type=module','-e',`
    import assert from 'node:assert/strict';
    import {readFile,writeFile,rm,readdir} from 'node:fs/promises';
    import sharp from 'sharp';
    import {read,project,backups} from './tools/content-editor/adapter.mjs';
    import {pack,compare} from './tools/content-editor/exchange.mjs';
    assert.equal(project,process.env.WEIKA_DATA_ROOT);
    const local=await read(), data=structuredClone(local.data);
    const original=await pack(data,false);
    assert.equal((await compare(data,original)).rows.length,0);
    const item=data.products.find(p=>p.homeFeatures?.length) || data.products[0];
    if (!item.homeFeatures?.length) item.homeFeatures=[{id:'sample',title:'质保',description:'1年'}];
    item.homeFeatures[0].description+='test';
    item.name+='test';
    const localItem=local.data.products.find(p=>p.id===item.id);
    localItem.name+='local';
    const photo='/assets/content/exchange-test.png';
    const file=project+'/public'+photo;
    await sharp({create:{width:1,height:1,channels:3,background:'red'}}).png().toFile(file);
    item.detailImages.push(photo);
    const zip=await pack(data,true), json=await pack(data,false);
    await rm(file);
    assert.ok((await compare(local.data,json)).missing.includes(photo));
    const plan=await compare(local.data,zip);
    console.log(plan.rows.map(r=>[r.label,r.status]));
    assert.ok(plan.rows.some(r=>r.status==='双方冲突'));
    const selected=plan.rows.flatMap((r,i)=>r.status==='客户修改'?[i]:[]);
    await assert.rejects(plan.apply(selected,'stale'));
    await assert.rejects(readFile(file));
    const retry=await compare(local.data,zip);
    await retry.apply(selected,local.revision);
    assert.ok((await readFile(file)).length);
    const after=(await read()).data.products.find(p=>p.id===item.id);
    assert.equal(after.name,localItem.name);
    assert.deepEqual(after.homeFeatures,item.homeFeatures);
    assert.ok((await readdir(backups)).some(f=>f.endsWith('.bak')));
    console.log('exchange OK');
  `],{stdio:'inherit'});
} finally { await rm(root,{recursive:true,force:true}); }
