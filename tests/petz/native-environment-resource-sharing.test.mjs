import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createBrowserRuntimeFilesystem,shareNativeEnvironmentResourceSnapshots} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules,shareVerifiedEnvironmentResourceSnapshots} from '../../web/petz/native-texture-resources.js';
const hash=b=>createHash('sha256').update(b).digest('hex'),path='C:/Petz/Resource/Area/Test.env',root='C:/Petz/Resource';
function setup({deferred=false,badSecond=false,conversion=false}={}){
 const bytes=Uint8Array.of(1,2,3,4),sources=[bytes.slice(0,2),bytes.slice(2)],registry=createNativeResourceModuleRegistry();
 const module=Object.freeze({container:'Area/Test.env',size:4,sha256:hash(bytes)});
 const resources=sources.map((source,i)=>({metadata:Object.freeze({container:module.container,type:'TXT',name:String(i),language:'1033',offset:2*i,size:2,sha256:badSecond&&i===1?'0'.repeat(64):hash(source),...(conversion&&i===1?{conversion:'test-conversion'}:{})}),bytes:source}));
 registerNativeResourceModules(registry,[{module,resources}]);
 const fs=createBrowserRuntimeFilesystem({files:[{path,bytes:deferred?null:bytes,size:4}],currentDirectory:'C:/Petz'});
 const read=i=>{const h=registry.hostServices,r=h.findResource(module,String(i),'TXT'),l=h.loadResource(module,r),b=h.lockResource(l).slice();h.freeResource(l);return b;};
 return{bytes,sources,registry,module,fs,read};
}
test('sharing authenticates owners and never accepts caller arrays or partial validation',async()=>{
 const a=setup();await assert.rejects(shareVerifiedEnvironmentResourceSnapshots(a.registry,[{container:'Area/Test.env',bytes:a.bytes}]),/private filesystem snapshot/);
 await assert.rejects(shareNativeEnvironmentResourceSnapshots(a.fs,{},root),/module registry/);
 const b=setup({badSecond:true});assert.equal((await shareNativeEnvironmentResourceSnapshots(b.fs,b.registry,root)).bytes,0);
 b.sources[0][0]=9;assert.equal(b.read(0)[0],9); // first row was not partly repointed
});
test('async validation rechecks current source bytes before any row is repointed',async()=>{
 const a=setup(),original=crypto.subtle.digest;let changed=false;
 crypto.subtle.digest=async function(...args){const result=await original.apply(this,args);if(args[1].byteLength===2&&!changed){changed=true;a.sources[0][0]=9;}return result;};
 try{assert.equal((await shareNativeEnvironmentResourceSnapshots(a.fs,a.registry,root)).bytes,0);}finally{crypto.subtle.digest=original;}
 assert.equal(changed,true);assert.equal(a.read(0)[0],9);assert.deepEqual(a.read(1),Uint8Array.of(3,4));
});
test('deferred supply and same-size editor overwrite preserve the old immutable resource snapshot',async()=>{
 const a=setup({deferred:true});assert.equal((await shareNativeEnvironmentResourceSnapshots(a.fs,a.registry,root)).bytes,0);
 a.fs.supplyFile({path,bytes:a.bytes});a.bytes.fill(9);
 assert.deepEqual(await shareNativeEnvironmentResourceSnapshots(a.fs,a.registry,root),{modules:1,resources:2,bytes:4});
 assert.equal((await shareNativeEnvironmentResourceSnapshots(a.fs,a.registry,root)).bytes,0);
 const h=a.fs.hostServices,output=h.constructNativeEditorFileOutput(path,0x82,0x1a4,1),data=Uint8Array.of(8,8,8,8);
 h.writeNativeEditorFileOutput(output,data,4);data.fill(0);h.closeNativeEditorFileOutput(output);h.destroyNativeEditorFileOutput(output);
 assert.deepEqual(a.fs.fileBytes(path),Uint8Array.of(8,8,8,8));assert.deepEqual(a.read(0),Uint8Array.of(1,2));assert.deepEqual(a.read(1),Uint8Array.of(3,4));
 assert.throws(()=>a.fs.supplyFile({path,bytes:Uint8Array.of(0,0,0,0)}));
});
test('converted rows keep independent sources while ordinary rows share',async()=>{
 const a=setup({conversion:true});assert.deepEqual(await shareNativeEnvironmentResourceSnapshots(a.fs,a.registry,root),{modules:1,resources:1,bytes:2});
 a.sources[0][0]=9;a.sources[1][0]=9;assert.equal(a.read(0)[0],1);assert.equal(a.read(1)[0],9);
});

test('caller slice overrides and typed-array subclasses cannot mint authenticated aliases',async()=>{
 class Borrowed extends Uint8Array{slice(){return this;}}
 for(const bytes of [Uint8Array.of(1,2,3,4),new Borrowed([1,2,3,4])]){
  bytes.slice=()=>bytes;const a=setup();
  const fs=createBrowserRuntimeFilesystem({files:[{path,bytes}],currentDirectory:'C:/Petz'});bytes.fill(9);
  assert.deepEqual(fs.fileBytes(path),Uint8Array.of(1,2,3,4));
  assert.equal((await shareNativeEnvironmentResourceSnapshots(fs,a.registry,root)).bytes,4);
  bytes.fill(7);assert.deepEqual(a.read(0),Uint8Array.of(1,2));
 }
});

test('species returning same-length caller-owned storage cannot change a private snapshot',async()=>{
 const caller=Uint8Array.of(1,2,3,4);
 class SpeciesAlias extends Uint8Array{static get [Symbol.species](){return function(){return caller;};}}
 const bytes=new SpeciesAlias([1,2,3,4]),a=setup();
 const fs=createBrowserRuntimeFilesystem({files:[{path,bytes}],currentDirectory:'C:/Petz'});
 caller.fill(9);bytes.fill(8);assert.deepEqual(fs.fileBytes(path),Uint8Array.of(1,2,3,4));
 assert.equal((await shareNativeEnvironmentResourceSnapshots(fs,a.registry,root)).bytes,4);
 caller.fill(0);assert.deepEqual(a.read(1),Uint8Array.of(3,4));
});
