import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseOptions,NATIVE_CASE_DEFAULT_TOYS} from '../../web/petz/native-case-options.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeCaseHostAdd} from '../../web/petz/native-case-host-add.js';
// Case Host +14 4e2560 and its list persistence 4e2250, on a real Case after Case4e49f0.
function setup(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),registry=new Map(),loads=[],calls=[],shell={field278:0,flag2c4:0};
 const world={...heap.hostServices,nextRandom:()=>0,mapNativeLoadInfoId:n=>n,getNativeCaseOptionsStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>shell,
  regOpenKeyExA:(a,b,c,d,h)=>{h.field0='settings';return 0;},regCloseKey:()=>0,regCreateKeyExA:(a,b,c,d,e,f,g,h)=>{h.field0='settings';return 0;},
  regSetValueExA:(h,name,z,type,bytes,size)=>{registry.set(name,bytes.slice(0,size));return 0;},
  regQueryValueExA:(h,name,z,t,out,count)=>{const v=registry.get(name);if(!v)return 2;out.set(v.subarray(0,Math.min(v.length,out.length)));return 0;},
  loadNativeCaseFilmstripDownload:(type,path,selector)=>{const r={selector};loads.push(r);return r;},castNativeCaseFilmstripDownload:value=>value,
  invokeNativeCaseHostChildVirtual:(a,t,slot,...args)=>{calls.push([slot,...args]);return slot===0x20?1:0;}};
 const caseActor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
 world.global6658d0=world.allocateNativePetConstruction(0x3000);createNativeOptionStorage(world).initialize(world.global6658d0);
 world.global66a348=world.allocateNativePetConstruction(7*0x430);world.global66a34c=7;const ctor=createNativeBreedLoadInfo(world),rows=nativeLoadInfoRows(world.global66a348);
 for(let i=0;i<7;i++){const row=ctor.construct(rows[i],100+i);row.field314=2;row.field308=i;row.field202.set([...NATIVE_CASE_DEFAULT_TOYS[0][i]].map(c=>c.charCodeAt(0)));}
 const bytes=new Uint8Array(24),d=new DataView(bytes.buffer);d.setUint16(10,200,true);d.setUint16(8,100,true);
 caseActor.execution.field3c24={fieldc:1,field112:0,field148:{field88:1,field84:[{field10:'ToyzA',field14:0,field1c:1,field18:bytes}]}};
 createNativeCaseOptions(world).load(caseActor);
 // Writes above 2048 bytes take 477ab0's large-option file path; capture them by name.
 world.writeNativeShellOption477ab0=(store,name,source,size)=>{registry.set(name,(source instanceof Uint8Array?source:heap.bytes(source)).slice(0,size));return 1;};
 const toy=(id,path,flags=2)=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c6c),'alpo');a.execution.field0={address:0x1234};a.execution.field39a8=flags;
  const b=heap.bytes(a,0x3694,0x430);new DataView(b.buffer,b.byteOffset).setUint16(0,id,true);b.set([...path].map(c=>c.charCodeAt(0)),0x202);new DataView(b.buffer,b.byteOffset).setInt32(0x308,42,true);return a;};
 const ids=()=>{const s=caseActor.execution,p=s.field439c;return p?[...Array(s.field43a0)].map((_,i)=>heap.bytes(p)[i*2]|(heap.bytes(p)[i*2+1]<<8)):[];};
 return{heap,world,caseActor,registry,loads,calls,shell,toy,ids,api:createNativeCaseHostAdd(world)};
}
const count=f=>new DataView(f.registry.get('Case ListSize').buffer).getInt32(0,true);
test('a new toy is listed, persisted with its filmstrip, then removed with +6c(1) and +2a8(1,-1)',()=>{
 const f=setup(),s=f.caseActor.execution,before=s.field3dcc,toy=f.toy(300,String.raw`\Resource\Toyz\Bone.toy`),second={};
 assert.equal(f.api.add(s.field3430,toy,second),1);
 assert.deepEqual(f.ids(),[300]);assert.equal(s.field3dcc,before+1);assert.equal(s.field3dd8,before+1);assert.equal(f.loads.at(-1).selector,42);
 assert.equal(String.fromCharCode(...nativeLoadInfoRows(s.field3dc8)[before].field202.subarray(0,23)),String.raw`\Resource\Toyz\Bone.toy`);
 assert.equal(count(f),before+1);assert.equal(f.registry.get('Case NameInfo').length,(before+1)*260);
 assert.deepEqual(f.calls,[[0x20],[0x6c,1],[0x2a8,1,-1]]);assert.equal(f.shell.flag2c4,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('a known path or an ID of 15000+ is only recorded by ID; duplicates are not re-added',()=>{
 const f=setup(),s=f.caseActor.execution,before=s.field3dcc;
 f.api.add(s.field3430,f.toy(101,NATIVE_CASE_DEFAULT_TOYS[0][1]),0);f.api.add(s.field3430,f.toy(15000,String.raw`\Resource\Toyz\New.toy`),0);f.api.add(s.field3430,f.toy(101,NATIVE_CASE_DEFAULT_TOYS[0][1]),0);
 assert.deepEqual(f.ids(),[101,15000]);assert.equal(s.field3dcc,before);assert.deepEqual(f.calls.filter(c=>c[0]===0x2a8),[]);
});
test('the gate rejects a child without +39a8 bit1 or a false +20 before any change',()=>{
 const f=setup(),s=f.caseActor.execution;
 assert.equal(f.api.add(s.field3430,f.toy(7,'x',0),0),0);assert.deepEqual(f.calls,[]);
 f.world.invokeNativeCaseHostChildVirtual=(a,t,slot)=>{f.calls.push([slot]);return 0;};assert.equal(f.api.add(s.field3430,f.toy(7,'x'),0),0);assert.deepEqual(f.calls,[[0x20]]);assert.deepEqual(f.ids(),[]);
});
test('the WORD ID list grows to max(needed, 2*capacity) and keeps earlier IDs',()=>{
 const f=setup(),s=f.caseActor.execution;for(const id of[1,2,3,4,5])f.api.add(s.field3430,f.toy(id,NATIVE_CASE_DEFAULT_TOYS[0][0]),0);
 assert.deepEqual(f.ids(),[1,2,3,4,5]);assert.equal(s.field43a4,8);
});
