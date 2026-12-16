import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createBrowserRuntimeFilesystem,isRuntimeFilesystemSnapshot} from '../../web/petz/browser-runtime-filesystem.js';
import {mountNativeCaseSkin,createCasePacketReader} from '../../web/petz/native-case-resources.js';
import {createFixedNativeResourceProvider} from '../../web/petz/native-fixed-resources.js';
const original=Uint8Array.of(66,77,1,2,3),sha=createHash('sha256').update(original).digest('hex');
const resources=createFixedNativeResourceProvider({inventory:[],scope:'case-startup-resources',label:'Case fixture'});
const create=createCasePacketReader(resources.fromPayload,{size:original.length,sha256:sha});
const packet=encoded=>({version:1,scope:'case-startup-resources',modules:[],files:[{path:'Skinz/Default.bmp',size:5,sha256:sha,encoded}]});

test('Case skin keeps only an exact-width private clone and isolates borrowed storage before hashing',async t=>{
 const clone=t.mock.method(globalThis,'structuredClone'),digest=t.mock.method(crypto.subtle,'digest');
 for(const kind of ['private','shared','subview','base64']){
  const encoded=kind==='shared'?new Uint8Array(new SharedArrayBuffer(5)):
   kind==='subview'?new Uint8Array(7).subarray(1,6):kind==='base64'?Buffer.from(original).toString('base64'):new Uint8Array(5);
  if(typeof encoded!=='string')encoded.set(original);
  clone.mock.resetCalls();digest.mock.resetCalls();
  const ready=create({payload:packet(encoded)});
  const snapshot=clone.mock.calls[0].result.files[0].encoded,hashed=digest.mock.calls[0].arguments[1];
  assert.ok(hashed.buffer instanceof ArrayBuffer,kind);
  assert.equal(hashed.byteOffset,0,kind);
  assert.equal(hashed.buffer.byteLength,original.length,kind);
  assert.equal(hashed===snapshot,kind==='private',kind);
  if(kind==='shared'||kind==='subview')snapshot.fill(99);
  if(typeof encoded!=='string')encoded.fill(99);
  const provider=await ready;
  assert.deepEqual(provider.getFileBytes('Skinz/Default.bmp'),original);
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
