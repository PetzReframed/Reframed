import test from 'node:test';
import assert from 'node:assert/strict';
import {createDesktopLocalFiles} from '../../web/shared/desktop-local-files.js';
import {localFileDigest} from '../../web/shared/browser-local-files-store-core.js';

test('desktop Local Files reads external edits, and uses ordinary file bytes for writes and backup restore',async()=>{
 let listings=0;
 const files=new Map(),root='/__desktop/resources';
 async function save(name,bytes){
  files.set(name,{folder:'songs',name,id:await localFileDigest(bytes),size:bytes.length,modifiedMs:2000,createdMs:1000,bytes});
 }
 const fetch=async(url,options)=>{
  assert.equal(options.headers['X-Reframed-Resources'],'1');
  if(url===root){listings++;return Response.json({path:'resources/oddballz',files:[...files.values()].map(({bytes,...row})=>row)});}
  if(url===root+'/restore'){
   const archive=new Uint8Array(await options.body.arrayBuffer()),length=new DataView(archive.buffer).getUint32(0);
   const [row]=JSON.parse(new TextDecoder().decode(archive.slice(4,4+length))),data=archive.slice(4+length);
   assert.deepEqual([row.folder,row.name,row.id,row.size,row.createdMs],['songs','First.wav',await localFileDigest(data),data.length,1000]);
   if(files.has(row.name)&&options.headers['If-None-Match']==='*')return new Response(null,{status:409});
   await save(row.name,data);return Response.json({imported:1,kept:0,duplicates:0,total:1});
  }
  const name=decodeURIComponent(url.split('/').at(-1)),old=files.get(name);
  if(old && options.headers['If-Match']!=='"'+old.id+'"')return new Response(null,{status:412});
  if(options.method==='PUT'){assert.equal(options.headers['If-None-Match'],'*');await save(name,options.body);return Response.json({file:files.get(name)});}
  if(options.method==='DELETE'){files.delete(name);return new Response(null,{status:204});}
  return new Response(old.bytes);
 };
 const kinds={kept:f=>f==='songs',check(){},checkStored(){}};
 const store=createDesktopLocalFiles({fetch,kinds,limits:{fileBytes:100}});
 const name='First.wav',bytes=Uint8Array.of(1,2),stat={mtime:2,ctime:1};
 const row=await store.put({name,folder:'songs',bytes,stat});
 assert.deepEqual(files.get(name).bytes,bytes);
 await store.list();
 const before=listings;
 assert.deepEqual((await store.backupEntry(row.key)).bytes,bytes);
 assert.equal(listings,before);
 await save(name,Uint8Array.of(3,4,5));
 const edited=await store.backupEntry(row.key);
 assert.deepEqual(edited.bytes,Uint8Array.of(3,4,5));
 await assert.rejects(store.remove(row.key,row.id),{code:'file-changed'});
 assert.deepEqual(files.get(name).bytes,edited.bytes);
 await store.remove(row.key,edited.id);
 assert.deepEqual(await store.list(),[]);
 assert.equal((await store.restoreFiles([edited])).imported,1);
 await assert.rejects(store.restoreFiles([edited],{exclusive:true}),{code:'exists'});
 assert.deepEqual((await store.read(row.key)).bytes,edited.bytes);
 assert.equal(store.path,'resources/oddballz');
});
