import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeCaseOptions,NATIVE_CASE_DEFAULT_TOYS} from '../../web/petz/native-case-options.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows,nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeCaseHostAdd} from '../../web/petz/native-case-host-add.js';
import {createNativeCaseCleanup} from '../../web/petz/native-case-cleanup.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
// The Surprise lid (Sprite_PLid, LoadInfo flags 1) and the Case. Case Host +14
// (4e2560) admits only children with LoadInfo bit 1 (+39a8 & 2), so the
// original refuses a lid. A lid lifted off its present stays in the room when
// the present goes into the Case (the present's deletion only deletes the
// contents of its Host), and Options > Cleanup cannot put it away either. The
// port admits a lid that is not on a present, without a row of its own: the
// present's row brings a fresh lid back (its OnceOnly fill runs again).
const module=inventory.find(x=>x.container==='Toyz/Surprise.toy');
function setup(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0)}),registry=new Map(),shell={field278:0,flag2c4:0,flag2d:1};
 const world={...heap.hostServices,nextRandom:()=>0,mapNativeLoadInfoId:n=>n,getNativeCaseOptionsStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>shell,
  loadNativeCaseFilmstripDownload:(type,path,selector)=>({selector}),castNativeCaseFilmstripDownload:value=>value,
  getNativeSurpriseStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),global66a094:null,global66a810:{field4c:null,field50:0},
  regOpenKeyExA:(a,b,c,d,h)=>{h.field0='settings';return 0;},regCloseKey:()=>0,regCreateKeyExA:(a,b,c,d,e,f,g,h)=>{h.field0='settings';return 0;},
  regSetValueExA:(h,name,z,type,bytes,size)=>{registry.set(name,bytes.slice(0,size));return 0;},
  regQueryValueExA:(h,name,z,t,out,count)=>{const v=registry.get(name);if(!v)return 2;out.set(v.subarray(0,Math.min(v.length,out.length)));return 0;}};
 const caseActor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
 world.global6658d0=world.allocateNativePetConstruction(0x3000);createNativeOptionStorage(world).initialize(world.global6658d0);
 world.global66a348=world.allocateNativePetConstruction(7*0x430);world.global66a34c=7;const ctor=createNativeBreedLoadInfo(world),rows=nativeLoadInfoRows(world.global66a348);
 for(let i=0;i<7;i++){const row=ctor.construct(rows[i],100+i);row.field314=2;row.field308=i;row.field202.set([...NATIVE_CASE_DEFAULT_TOYS[0][i]].map(c=>c.charCodeAt(0)));}
 const bytes=new Uint8Array(24),d=new DataView(bytes.buffer);d.setUint16(10,200,true);d.setUint16(8,100,true);
 caseActor.execution.field3c24={fieldc:1,field112:0,field148:{field88:1,field84:[{field10:'ToyzA',field14:0,field1c:1,field18:bytes}]}};
 createNativeCaseOptions(world).load(caseActor);world.writeNativeShellOption477ab0=(store,name,source,size)=>{registry.set(name,(source instanceof Uint8Array?source:heap.bytes(source)).slice(0,size));return 1;};
 // The Surprise objects from the original module; +39a8 is the LoadInfo flags word (resource 10/1003: 3, 1, 1).
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));
 const make=(selector,id,flags)=>{heap.bytes(info).fill(0);info.field308=selector;info.field0=id;const a=factory.getSprite(module,info,null);a.execution.field39a8=flags;a.execution.field3b64=null;return a;};
 const present=make(0,10045,3),lid=make(1,10177,1),maker=make(2,10178,1);
 const area={field0:'area',flag8:0,field110:[],field114:0,flag109:0,field10c:3},host=(a,h)=>{a.execution.field3b64=h;};
 const put=(h,children)=>{const b=world.allocateNativePetConstruction(Math.max(children.length*4,4));children.forEach((c,i)=>heap.writePointer(b,i*4,c));Object.assign(h,{flag8:children.length?1:0,field110:b,field114:children.length});};
 world.global66a820=area;world.global66ab54=caseActor;world.setNativeCaseSize4e2b90=()=>{}; //SetSize 4e2b90 is outside this check
 world.castNativeHost=(actor,h,type)=>h===area?(type==='Area'?h:null):h===present.execution.field3430&&type==='AlpoSprite'?present:null;
 const close=()=>{for(const a of[present,lid,maker]){a.execution.field3b64=null;createNativeActorDeletion(world).invoke(a,a.execution.field0,0,1);}world.freeNativePetConstruction(info);};
 return{heap,world,caseActor,registry,present,lid,maker,area,host,put,close,add:createNativeCaseHostAdd(world),cleanup:createNativeCaseCleanup(world)};
}
test('Cleanup puts away a Surprise lid left in the room after its present went into the Case, without a Case row',()=>{
 const f=setup(),s=f.caseActor.execution,rows=s.field3dcc,before=[...f.registry];
 assert.equal(nativeFamilyRoomToyKind(f.lid.execution.field0),'surpriselid');assert.equal(f.lid.execution.flag365d,1,'the lid is caseable');
 f.host(f.lid,f.area);f.put(f.area,[f.lid]);
 f.cleanup.cleanUpPlaypen(f.caseActor,1);
 assert.equal(f.lid.execution.flag1c8,1,'the stray lid is deleted by the Case');
 assert.equal(s.field3dcc,rows,'no Case row is added for the lid');assert.deepEqual([...f.registry],before,'Case options are unchanged');
 assert.equal(f.heap.stackDiagnostics().frames,0);f.close();
});
test('a dropped stray lid goes into the Case; a lid on its present is still refused',()=>{
 const f=setup(),s=f.caseActor.execution,rows=s.field3dcc,calls=[],real=f.world;
 f.host(f.lid,f.present.execution.field3430);assert.equal(f.add.add(s.field3430,f.lid,0),0,'a lid on its present stays with it');assert.equal(f.lid.execution.flag1c8,0);
 f.host(f.lid,f.area);real.invokeNativeCaseHostChildVirtual=(a,t,slot,...args)=>{calls.push([a===f.lid,slot,...args]);return slot===0x20?1:0;};
 const cursor={};assert.equal(f.add.add(s.field3430,f.lid,cursor),1);
 assert.deepEqual(calls,[[true,0x20],[true,0x6c,1],[true,0x2a8,1,-1]],'the put-away tail of 4e2560: +6c(1), then the drop foley');
 assert.equal(s.field3dcc,rows);delete real.invokeNativeCaseHostChildVirtual;f.close();
});
// The Bubble Maker (Sprite_Bubl_B1, LoadInfo flags 1) has the same gap: GetSprite
// 10002879 makes it caseable and AlpoSprite 4a68f1 saveable, so Cleanup hands it
// to the gate, which refuses it, and the unsaveable pass keeps it too.
test('Cleanup puts away a Bubble Maker taken out of its present, without a Case row',()=>{
 const f=setup(),s=f.caseActor.execution,rows=s.field3dcc,before=[...f.registry];
 assert.equal(nativeFamilyRoomToyKind(f.maker.execution.field0),'bubblemaker');assert.equal(f.maker.execution.flag365d,1,'the Bubble Maker is caseable');assert.equal(f.maker.execution.flag366a,1,'and saveable');
 f.host(f.maker,f.area);f.put(f.area,[f.maker]);
 f.cleanup.cleanUpPlaypen(f.caseActor,1);
 assert.equal(f.maker.execution.flag1c8,1,'the stray Bubble Maker is deleted by the Case');
 assert.equal(s.field3dcc,rows,'no Case row is added for the Bubble Maker');assert.deepEqual([...f.registry],before,'Case options are unchanged');
 assert.equal(f.heap.stackDiagnostics().frames,0);f.close();
});
test('a dropped stray Bubble Maker goes into the Case; one inside its present is still refused',()=>{
 const f=setup(),s=f.caseActor.execution,rows=s.field3dcc,calls=[],real=f.world;
 f.host(f.maker,f.present.execution.field3430);assert.equal(f.add.add(s.field3430,f.maker,0),0,'a Bubble Maker in its present stays with it');assert.equal(f.maker.execution.flag1c8,0);
 f.host(f.maker,f.area);real.invokeNativeCaseHostChildVirtual=(a,t,slot,...args)=>{calls.push([a===f.maker,slot,...args]);return slot===0x20?1:0;};
 const cursor={};assert.equal(f.add.add(s.field3430,f.maker,cursor),1);
 assert.deepEqual(calls,[[true,0x20],[true,0x6c,1],[true,0x2a8,1,-1]],'the put-away tail of 4e2560: +6c(1), then the drop foley');
 assert.equal(s.field3dcc,rows);delete real.invokeNativeCaseHostChildVirtual;f.close();
});
