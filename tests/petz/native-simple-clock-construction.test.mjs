import test from 'node:test';import assert from 'node:assert/strict';import {register} from 'node:module';
register('./fixtures/simple-clock-candidates/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {createNativeFamilyRoomToyInitialization}=await import('../../web/petz/native-family-room-toy-initialization.js');
const {createNativeFamilyRoomToyPhases}=await import('../../web/petz/native-family-room-toy-phases.js');
const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {isNativeSimpleClockTable,isNativeSimpleClockHostTable}=await import('../../web/petz/native-simple-clock.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const modules=['Art Deco Clock','School Clock'].map(name=>inventory.find(m=>m.container===`Toyz/${name}.toy`));
function fixture(module){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),getNativeSimpleClockStackBytes:(_a,n)=>{const b=new Uint8Array(n).fill(0xa5);frames.push(b);return b;},getNativeClockDestructionStackBytes:(_a,n)=>new Uint8Array(n)},raw=world.allocateNativePetConstruction(0x3c8c),actor=createNativeFamilyRoomToyConstruction(world).construct(raw,module);return{heap,world,raw,actor,s:actor.execution,frames};}
test('both source constructors preserve small tail padding and canonical displaced head through raw pointer aliases and actual deletion',()=>{
 for(const module of modules){const f=fixture(module),t=nativeFamilyRoomToyTables(module);assert.equal(f.s.field0,t.root);assert.ok(isNativeSimpleClockTable(t.root));assert.ok(isNativeSimpleClockHostTable(t.host));assert.ok(!isNativeSimpleClockTable({...t.root}));assert.equal(f.s.field3c80.field0,t.head);assert.equal(f.s.field3c80.field4,f.s.field3c80);assert.equal(f.s.field3c80.field8,f.s.field3c80);assert.equal(f.s.field3c78,-1);assert.ok(f.raw.subarray(0x3c7c,0x3c80).every(n=>n===0xa5));assert.deepEqual(f.frames.map(b=>b.length),[8,8]);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.resolvePointer(f.heap.token(f.actor)).execution,f.s);
  createNativeActorDeletion(f.world).invoke(f.actor,t.root,0,1);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('candidate factories use exact actor size and four original auxiliary wrappers',()=>{
 for(const module of modules){const f=fixture(module),factory=createNativeFamilyRoomToyFactory(f.world,f.heap),info=nativeLoadInfoStorage(f.world.allocateNativePetConstruction(0x430));info.backing.fill(0);info.field0=10001;
  const actor=factory.getSprite(module,info,null);assert.equal(f.heap.bytes(actor).length,0x3c8c);assert.equal(factory.castDownload(actor),actor);
  for(let i=1;i<5;i++){info.field308=i;const aux=factory.getSprite(module,info,null);assert.equal(aux.field0.rva,0x2794);assert.equal(f.heap.bytes(aux).length,8);assert.equal(factory.castDownload(aux),null);f.world.freeNativePetConstruction(aux);}
  createNativeActorDeletion(f.world).invoke(actor,actor.execution.field0,0,1);createNativeActorDeletion(f.world).invoke(f.actor,f.s.field0,0,1);f.world.freeNativePetConstruction(info);assert.equal(f.heap.diagnostics().heapAllocations,0);}
});
test('properties choose original color, capture rand and pre-rand roots, and never lookup Cuckoo frame names',()=>{
 for(const [i,module]of modules.entries()){const f=fixture(module),calls=[],replacement={replacement:true},old=f.s.field0;let n=0;
  f.world.nextRandom=()=>{n++;f.s.field0=replacement;f.world.nextRandom=()=>{throw Error('rand must remain captured');};return n*4;};
  f.world.invokeNativeFamilyRoomToyVirtual=(a,t,slot,...args)=>{calls.push([t,slot,...args]);};f.world.initializeNativeSimpleClockBase=(a,first,host)=>{calls.push(['base',a,first,host]);};
  createNativeFamilyRoomToyInitialization(f.world).properties(f.actor,old,1,null);
  assert.deepEqual(calls.slice(0,7).map(c=>c.slice(1)),[[0x190,2,8],[0x190,6,i===0?9:8],[0x190,7,12],[0x190,8,100],[0x190,9,91],[0x190,10,30],[0x190,26,18]]);assert.equal(calls[4][0],old);assert.equal(calls[5][0],replacement);assert.equal(calls[6][0],replacement);assert.equal(calls.at(-1)[0],'base');
 }
});
test('shared Host task and root Foley dispatch select the captured small-clock body',()=>{
 const f=fixture(modules[0]),host=f.s.field3430.field0,events=[];f.world.runNativeFamilyRoomToyBaseUpdate=function*(){yield 'pending';};f.world.invokeNativeFamilyRoomToyUpdateVirtual=(a,t,slot,...args)=>{events.push([slot,...args]);if(slot===0x21c)return{};};
 const task=createNativeFamilyRoomToyPhases(f.world).invokeHostTask(f.actor,host,8);assert.equal(task.next().value,'pending');assert.equal(f.heap.stackDiagnostics().bytes,40);assert.equal(task.next().done,true);assert.deepEqual(events.map(e=>e[0]),[0x48,0x1f8,0x21c]);
 f.world.nextRandom=()=>8;events.length=0;const soundFrames=[];f.world.getNativeFamilyRoomPhaseStackBytes=(_a,n)=>{soundFrames.push(n);return new Uint8Array(n);};f.s.flag18=0;const virtual=createNativeToyUpdateVirtuals(f.world);virtual(f.actor,f.s.field0,0x2a8,5,-1);assert.deepEqual(soundFrames,[16]);assert.equal(f.frames.at(-1).length,20);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('canonical simple-clock hold setters move the real rectangle through inherited Alpo geometry and reject table clones',()=>{
 for(const module of modules){const f=fixture(module),s=f.s,run=createNativeToyUpdateVirtuals(f.world);s.field3c24=null;s.field3b64=null;s.field3310=-1;s.flag3665=0;run(f.actor,s.field0,0x174,0x101);assert.equal(run(f.actor,s.field0,0x170),1);run(f.actor,s.field0,0x174,0);assert.equal(run(f.actor,s.field0,0x170),0);s.flag3667=0;assert.equal(run(f.actor,s.field0,0x214),0);s.flag3667=1;assert.equal(run(f.actor,s.field0,0x214),1);s.field140=10;s.field144=20;s.field148=30;s.field14c=40;const out={};run(f.actor,s.field0,0x40,out,100,200);assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[90,190,110,210]);assert.deepEqual(out,{x:100,y:200});assert.equal(s.flag3bcc,1);assert.throws(()=>run(f.actor,{...s.field0},0x40,{},1,2),/invokeUnknown/);}
});
