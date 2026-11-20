import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSpriteLoading} from '../../web/petz/native-sprite-loading.js';
const root=fileURLToPath(new URL('../..',import.meta.url));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const moduleHashes={'Catz/Bunny.cat':'8b41c1f2082bd1412e63945f289c2eca797df7cdf7fcb602faab90c3efdb243a','Dogz/Pig.dog':'be9ef0311d2a7bea351b88704f6e7d54b755f94a323e281e4751ae8589ccd6e8'};
const resourceHashes={bunnyF:'536c7b0468d5a6f3d692ba9a8e9ac9d20d89b798537a88fb5ebb3ebb5044272d',bunnyM:'b6c2bc43d72d854c26285bb10cd09bb54b207c8e2e745a7e08e5abcaa1b5769c',pigF:'153b0e6a472942cf40315971c850cecc72953e2bc19e74b7efed47055b7dfd8a',pigM:'76b851dc1e35b61014d8361164b4edd8bb6d2a90f4c05631bf6a584b1c1f38cb'};
let installed;
function resources(context){
 if(installed)return installed;
 if(!existsSync(`${root}/.venv/Scripts/python.exe`)||!existsSync(`${root}/resources/petz/index.json`)){context.skip('Imported original resources or project Python unavailable');return null;}
 const result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c',String.raw`
import json,base64,hashlib
from server.petz.import_assets import load_project_assets
assets=load_project_assets();result=[]
for name in ['Catz/Bunny.cat','Dogz/Pig.dog']:
 pe=assets.pe(assets.resource_root/name)
 result.append({'module':name,'sha256':hashlib.sha256(pe.data).hexdigest(),'resources':[{'name':r.name,'language':r.language,'encoded':base64.b64encode(pe.data[r.offset:r.offset+r.size]).decode()} for r in pe.resources if r.kind=='SPR']})
print(json.dumps(result))
`],{cwd:root,encoding:'utf8',maxBuffer:1024*1024});
 assert.equal(result.status,0,result.stderr);const modules=JSON.parse(result.stdout);assert.equal(modules.length,2);
 installed=[];
 for(const module of modules){assert.equal(module.sha256,moduleHashes[module.module]);assert.equal(module.resources.length,module.module.startsWith('Catz')?12:4);
  for(const resource of module.resources){assert.equal(resource.language,'1033');const bytes=Uint8Array.from(Buffer.from(resource.encoded,'base64'));
   const kind=module.module.startsWith('Dogz')||resource.name.includes('NEWBREED')?'pig':'bunny',sex=resource.name.at(-1);assert.equal(digest(bytes),resourceHashes[kind+sex]);
   installed.push({module:module.module,name:resource.name,bytes});
  }
 }
 assert.equal(installed.length,16);assert.equal(new Set(installed.map(r=>r.module+'/'+r.name)).size,16);return installed;
}
// Read original record boundaries independently of the production loader.
function records(resource){const b=resource.bytes,d=new DataView(b.buffer,b.byteOffset,b.length),count=d.getUint32(0,true),payloadBase=4+count*4;assert.equal(count,2);
 return Array.from({length:count},(_,i)=>{const offset=d.getUint32(4+i*4,true),start=payloadBase+offset,n=d.getUint8(start);let at=start+1;
  const name=b.slice(at,at+n+1);assert.equal(name[n],0);assert.equal(Buffer.from(name.subarray(0,n)).toString('latin1'),i===0?'NormA':'PushA');at+=n+1;
  const metadata=d.getInt32(at,true),frames=d.getUint32(at+4,true);at+=8;const words=Array.from({length:frames*6},(_,j)=>d.getUint32(at+j*4,true));at+=frames*24;
  const size=d.getUint32(at,true);at+=4;const payload=b.slice(at,at+size);assert.equal(payload.length,size);assert.equal(at+size,i+1<count?payloadBase+d.getUint32(8+i*4,true):b.length);
  assert.equal(metadata,8);assert.equal(frames,1);assert.ok(size===227||size===364);
  return {source:b.subarray(start),name,metadata,frames,words,payload};});
}
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},loader=createNativeSpriteLoading(world),raw=world.allocateNativePetConstruction(0x28),sprite=loader.construct(raw);return {heap,world,loader,raw,sprite};}
function verify(f,row){const s=f.sprite;assert.equal(s.field0,row.metadata);assert.equal(s.field1c,row.frames);assert.equal(s.field20,1);assert.equal(s.field4,row.payload.length);assert.equal(s.fieldc,0);assert.equal(s.field24,null);
 assert.deepEqual(f.heap.bytes(s.field10),row.name);assert.deepEqual(f.heap.bytes(s.field8),row.payload);const frames=f.heap.bytes(s.field18),d=new DataView(frames.buffer,frames.byteOffset,frames.length);assert.deepEqual(Array.from({length:row.words.length},(_,i)=>d.getUint32(i*4,true)),row.words);
 assert.equal(f.heap.diagnostics().heapAllocations,4);assert.equal(f.heap.diagnostics().allocatedBytes,0x28+24+row.name.length+row.payload.length);
}
test('all16 installed Bunny/Pig SPR resources load both original sequences and release every owned allocation',async context=>{const all=resources(context);if(!all)return;let count=0;
 for(const resource of all)await context.test(resource.module+'/'+resource.name,()=>{const originalDigest=digest(resource.bytes);
  for(const row of records(resource)){const f=fixture();assert.equal(f.loader.load(f.sprite,row.source),true);verify(f,row);assert.equal(f.sprite.field14,-1515870811);f.heap.bytes(f.sprite.field8)[0]^=255;assert.equal(digest(resource.bytes),originalDigest,'owned payload does not alias resource input');f.loader.destroy(f.sprite);assert.equal(f.heap.diagnostics().heapAllocations,1);assert.equal(f.heap.diagnostics().allocatedBytes,0x28);f.world.freeNativePetConstruction(f.raw);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.diagnostics().allocatedBytes,0);assert.equal(f.heap.diagnostics().globalLocks,0);count++;}
 });assert.equal(count,32);
});
test('one real sprite reloads all32 installed sequences while retaining frame capacity and retiring old name/payload ownership',context=>{const all=resources(context);if(!all)return;const f=fixture();let vector=null,count=0;
 for(const resource of all)for(const row of records(resource)){const oldName=f.sprite.field10,oldPayload=f.sprite.field8;f.loader.load(f.sprite,row.source);verify(f,row);if(vector)assert.equal(f.sprite.field18,vector);vector=f.sprite.field18;
  if(oldName)assert.throws(()=>f.heap.bytes(oldName),/freed/);if(oldPayload)assert.throws(()=>f.heap.bytes(oldPayload),/freed/);count++;
 }assert.equal(count,32);f.loader.destroy(f.sprite);assert.throws(()=>f.heap.bytes(vector),/freed/);f.world.freeNativePetConstruction(f.raw);assert.equal(f.heap.diagnostics().allocatedBytes,0);assert.equal(f.heap.diagnostics().heapAllocations,0);
});
