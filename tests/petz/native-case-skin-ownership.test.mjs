import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createBrowserRuntimeFilesystem,isRuntimeFilesystemSnapshot} from '../../web/petz/browser-runtime-filesystem.js';
import {mountNativeCaseSkin} from '../../web/petz/native-case-resources.js';

// Exercise the provider and its real digest, registry and decoding paths with
// a five-byte manifest. The stock skin is 1,440,056 bytes.
const original=Uint8Array.of(66,77,1,2,3),sha=createHash('sha256').update(original).digest('hex');
const url=new URL('../../web/petz/native-case-resources.js',import.meta.url);
const source=readFileSync(url,'utf8')
 .replace(/^import .* as inventory.*$/m,'const inventory=[];')
 .replace(/from '(\.\.?\/[^']+)'/g,(_,name)=>`from '${new URL(name,url).href}'`)
 .replace(/const size=1440056,sha256='[0-9a-f]+';/,`const size=5,sha256='${sha}';`);
const {createNativeCaseResourcesFromPayload:create}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const packet=encoded=>({version:1,scope:'case-startup-resources',modules:[],files:[{path:'Skinz/Default.bmp',size:5,sha256:sha,encoded}]});

test('Case skin keeps only an exact-width private clone and isolates borrowed storage before hashing',async()=>{
 for(const kind of ['private','shared','subview','base64']){
  const encoded=kind==='shared'?new Uint8Array(new SharedArrayBuffer(5)):
   kind==='subview'?new Uint8Array(7).subarray(1,6):kind==='base64'?Buffer.from(original).toString('base64'):new Uint8Array(5);
  if(typeof encoded!=='string')encoded.set(original);
  const slice=Uint8Array.prototype.slice;let copies=0,ready;
  Uint8Array.prototype.slice=function(...args){if(this.length===5)copies++;return slice.apply(this,args);};
  try{ready=create({payload:packet(encoded)});}finally{Uint8Array.prototype.slice=slice;}
  if(typeof encoded!=='string')encoded.fill(99);
  const provider=await ready;
  assert.deepEqual(provider.getFileBytes('Skinz/Default.bmp'),original);
  assert.equal(copies,kind==='shared'||kind==='subview'?1:0,kind);
 }
 for(const encoded of [new Uint8Array(4),new Uint8Array(6),new Uint8Array(5),'AAAAAAAA']){
  await assert.rejects(create({payload:packet(encoded)}),/exact original Default.bmp/);
 }
});

test('startup mounts the fresh Case skin snapshot without copying or exposing its original bytes',async()=>{
 const provider=await create({payload:packet(original)});
 const dir='C:/Petz/Skinz',path=dir+'/Default.bmp';
 const fs=createBrowserRuntimeFilesystem({files:[],directories:[dir],currentDirectory:dir});
 let supplied;
 mountNativeCaseSkin(fs,{getFileBytes(path){supplied=provider.getFileBytes(path);return supplied;}});
 assert.equal(isRuntimeFilesystemSnapshot(supplied),true);
 fs.fileBytes(path).fill(9);
 provider.getFileBytes('Skinz/Default.bmp').fill(8);
 assert.deepEqual(fs.fileBytes(path),original);
 fs.mountFile({path,bytes:Uint8Array.of(0)});
 assert.deepEqual(provider.getFileBytes('Skinz/Default.bmp'),original);
});
