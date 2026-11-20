import {register} from 'node:module';
register('./fixtures/bug-barn-candidate/loader.mjs',import.meta.url);
import test from 'node:test';
import assert from 'node:assert/strict';
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {nativeFamilyRoomToyKind}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {NATIVE_BUG_BARN_VARIANTS:variants}=await import('../../web/petz/native-bug-barn.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),sizes=[],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),getNativeBugBarnStackBytes:(_a,n)=>{sizes.push(n);return new Uint8Array(n).fill(0xa5);}},factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);return{heap,world,factory,info,sizes};}
for(const d of variants)test(d.kind+' actual factory has canonical moved head, scalar counter and exact source frame scopes',()=>{const f=fixture(),m=inventory.find(x=>x.container===d.container);f.info.field0=d.id;const a=f.factory.getSprite(m,f.info,null),s=a.execution;assert.equal(f.heap.bytes(a).length,d.size);assert.equal(nativeFamilyRoomToyKind(s.field0),d.kind);assert.equal(nativeFamilyRoomToyKind({...s.field0}),null);assert.equal(s.field3c70.field0.rva,d.tables[3]);assert.equal(f.heap.token(s.field3c70),f.heap.token(f.heap.resolvePointer(f.heap.token(a)).execution.field3c70));assert.equal(s.field3c68,0);s.field3c68=-1;assert.equal(new DataView(f.heap.bytes(a).buffer).getInt32(0x3c68,true),-1);assert.deepEqual(f.sizes,d.kind==='bugbarn'?[4,8]:[4]);assert.equal(f.factory.castDownload(a),a);createNativeActorDeletion(f.world).invoke(a,s.field0,0,1);assert.equal(f.sizes.at(-1),4);for(let i=1;i<=4;i++){f.info.field308=i;const aux=f.factory.getSprite(m,f.info,null);assert.equal(aux.field0.rva,d.auxiliary);assert.equal(f.factory.castDownload(aux),null);f.world.freeNativePetConstruction(aux);}f.info.field308=5;assert.equal(f.factory.getSprite(m,f.info,null),null);f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,0);});
test('Roach factory typed base failure retires moved head and frees pending allocation',()=>{const f=fixture(),d=variants[1],m=inventory.find(x=>x.container===d.container),before=f.heap.diagnostics();let a;f.world.constructNativeScriptSprite=owner=>{a=owner;throw Object.assign(Error('base failure'),{nativeCode:7});};assert.throws(()=>f.factory.getSprite(m,f.info,null),/base failure/);assert.throws(()=>f.heap.bytes(a),/freed/);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);f.world.freeNativePetConstruction(f.info);});

test('distinct factory owners coexist and captured Roach Host keeps its cadence across inherited yield',async()=>{
 const {createNativeFamilyRoomToyPhases}=await import('../../web/petz/native-family-room-toy-phases.js');
 const f=fixture(),actors=variants.map(d=>{f.info.field0=d.id;return f.factory.getSprite(inventory.find(m=>m.container===d.container),f.info,null);});
 assert.notEqual(actors[0].execution.field0,actors[1].execution.field0);assert.deepEqual(actors.map(a=>a.execution.field0.module.container),variants.map(d=>d.container));
 const roach=actors[1],root=roach.execution.field0,host=roach.execution.field3430.field0,calls=[];
 f.world.global66a7c0=f.heap.registerStaticStorage(new Uint8Array(80));
 f.world.runNativeFamilyRoomToyBaseUpdate=function*(a){assert.equal(a,roach);yield 'inherited';};
 f.world.invokeNativeFamilyRoomToyUpdateVirtual=(a,t,slot)=>{calls.push([a,t,slot]);};
 roach.execution.field3c68=14;
 const task=createNativeFamilyRoomToyPhases(f.world).invokeHostTask(roach,host,8);
 assert.equal(task.next().value,'inherited');assert.equal(roach.execution.field3c68,14);
 roach.execution.field0=actors[0].execution.field0;
 assert.equal(task.next().done,true);assert.equal(roach.execution.field3c68,0);
 assert.deepEqual(calls,[[roach,actors[0].execution.field0,0x1f8]]);
 roach.execution.field0=root;
 for(const actor of actors)createNativeActorDeletion(f.world).invoke(actor,actor.execution.field0,0,1);
 f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,0);
});
