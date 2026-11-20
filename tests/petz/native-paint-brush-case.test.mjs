import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeCaseOptions,NATIVE_CASE_DEFAULT_TOYS} from '../../web/petz/native-case-options.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows,nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeCaseDropTarget} from '../../web/petz/native-case-drop-target.js';
import {createNativeCaseHostAdd} from '../../web/petz/native-case-host-add.js';
import {createNativeCaseCleanup} from '../../web/petz/native-case-cleanup.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
// Actual Paint Can factory selector 1: ID10035/flags1; the original Case gate rejects it.
const module=inventory.find(x=>x.container==='Toyz/Paint Can.toy');
function setup(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0)}),registry=new Map(),shell={field278:0,flag2c4:0,flag2d:1};
 const world={...heap.hostServices,nextRandom:()=>0,nextUnixTime:()=>123,getNativeNullSprite:()=>null,getNativePaintLifecycleStackBytes:(_a,n)=>new Uint8Array(n),mapNativeLoadInfoId:n=>n,getNativeCaseOptionsStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>shell,
  loadNativeCaseFilmstripDownload:(type,path,selector)=>({selector}),castNativeCaseFilmstripDownload:value=>value,
  global66a094:null,global66a810:{field4c:null,field50:0},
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
 // Original Paint module selectors; +39a8 is the LoadInfo flags word.
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));
 const make=(selector,id,flags)=>{heap.bytes(info).fill(0);info.field308=selector;info.field0=id;info.field314=flags;const a=factory.getSprite(module,info,null);a.execution.field3b64=null;return a;};
 const can=make(0,10034,3),brush=make(1,10035,1);
 const area={field0:'area',flag8:0,field110:[],field114:0,flag109:0,field10c:3},host=(a,h)=>{a.execution.field3b64=h;};
 const put=(h,children)=>{const b=world.allocateNativePetConstruction(Math.max(children.length*4,4));children.forEach((c,i)=>heap.writePointer(b,i*4,c));Object.assign(h,{flag8:children.length?1:0,field110:b,field114:children.length});};
 world.global66a820=area;world.global66ab54=caseActor;world.setNativeCaseSize4e2b90=()=>{}; //SetSize 4e2b90 is outside this check
 world.castNativeHost=(actor,h,type)=>h===area?(type==='Area'?h:null):h===can.execution.field3430&&type==='AlpoSprite'?can:null;
 const close=()=>{for(const a of[can,brush]){a.execution.field3b64=null;createNativeActorDeletion(world).invoke(a,a.execution.field0,0,1);}world.freeNativePetConstruction(info);};
 return{heap,world,caseActor,registry,can,brush,area,host,put,close,add:createNativeCaseHostAdd(world),cleanup:createNativeCaseCleanup(world)};
}

function place(f){const s=f.caseActor.execution,t=f.brush.execution;
 Object.assign(s,{field140:0,field144:0,field148:100,field14c:100,field3de8:10,field3dec:10,field3df0:90,field3df4:90});
 Object.assign(t,{field140:20,field144:20,field148:40,field14c:40});t.field3430.flag8=0;f.host(f.brush,f.area);
}
test('actual Paint Brush passes Case drop geometry and is queued without a standalone catalog row',()=>{
 const f=setup();try{place(f);const s=f.caseActor.execution,b=f.brush.execution,rows=s.field3dcc,options=[...f.registry];
 assert.equal(nativeFamilyRoomToyKind(b.field0),'paintbrush');assert.equal(b.field39a8,1);assert.equal(b.flag365d,1);
 assert.equal(createNativeCaseDropTarget(f.world).accept(f.caseActor,f.brush),2,'public drop geometry requests Host admission');
 assert.equal(f.add.add(s.field3430,f.brush,0),1,'loose Brush must pass the Host gate');
 assert.equal(b.flag1c8,1,'actual deferred deletion byte');assert.equal(s.field3dcc,rows);assert.deepEqual([...f.registry],options);
 assert.equal(f.heap.stackDiagnostics().frames,0);
 }finally{f.close();}
});
test('Cleanup queues a loose Brush without changing catalog rows or Case options',()=>{
 const f=setup();try{place(f);f.put(f.area,[f.brush]);const rows=f.caseActor.execution.field3dcc,options=[...f.registry];
 f.cleanup.cleanUpPlaypen(f.caseActor,1);assert.equal(f.brush.execution.flag1c8,1);assert.equal(f.caseActor.execution.field3dcc,rows);assert.deepEqual([...f.registry],options);
 }finally{f.close();}
});
test('a Brush still hosted by its Can stays there when offered to the Case or Cleanup',()=>{
 const f=setup();try{f.host(f.can,f.area);f.host(f.brush,f.can.execution.field3430);f.put(f.can.execution.field3430,[f.brush]);f.put(f.area,[f.can]);f.can.execution.flag365d=0; // Keep the parent out for this selected contents-protection check.
 assert.equal(f.add.add(f.caseActor.execution.field3430,f.brush,0),0);f.cleanup.cleanUpPlaypen(f.caseActor,1);
 assert.equal(f.brush.execution.flag1c8,0);assert.equal(f.brush.execution.field3b64,f.can.execution.field3430);assert.equal(f.can.execution.field3430.field114,1);
 }finally{f.can.execution.field3430.flag8=0;f.can.execution.field3430.field114=0;f.close();}
});

test('Brush exception refuses null, noncurrent Area and unrelated embedded Host parents',()=>{
 const f=setup();try{for(const parent of [null,0,{...f.area},f.caseActor.execution.field3430]){f.host(f.brush,parent);assert.equal(f.add.add(f.caseActor.execution.field3430,f.brush,0),0);assert.equal(f.brush.execution.flag1c8,0);}
 f.world.global66a820=null;f.host(f.brush,null);assert.equal(f.add.add(f.caseActor.execution.field3430,f.brush,0),0);
 }finally{f.close();}
});
