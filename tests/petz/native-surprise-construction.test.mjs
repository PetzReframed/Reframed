import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/surprise-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {nativeFamilyRoomToyKind}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {nativeSurpriseStatics}=await import('../../web/petz/native-surprise.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const module=inventory.find(r=>r.container==='Toyz/Surprise.toy');
assert.ok(module);
test('original Surprise factory builds the present, lid, Bubble Maker and bubble with exact sizes, heads, flags and tails; teardown balances owners',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[],draws=[37*4],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),nextRandom:()=>draws.shift(),getNativeSurpriseStackBytes:(_a,n)=>{frames.push(n);return new Uint8Array(n).fill(0xa5);}},factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);
 const expect=[['surprise',0x3c84,0x3c78,[0x5038,0x5004,0x4fe4]],['surpriselid',0x3c74,0x3c68,[0x4ce0,0x4cac,0x4c8c]],['bubblemaker',0x3c74,0x3c68,[0x4980,0x494c,0x492c]],['bubble',0x3c94,0x3c88,[0x4598,0x4564,0x4544]]],actors=[];
 for(const[selector,[kind,size,head,[root,host,headTable]]]of expect.entries()){
  info.field308=selector;info.field0=[10045,10177,10178,10179][selector];const before=frames.length;const actor=factory.getSprite(module,info,null),s=actor.execution,b=heap.bytes(actor);actors.push(actor);
  assert.equal(b.length,size);assert.equal(nativeFamilyRoomToyKind(s.field0),kind);assert.equal(s.field0.rva,root);assert.equal(s.field3430.field0.rva,host);assert.equal(s.field130.field4+0x130,head);assert.equal(s['field'+head.toString(16)].field0.rva,headTable);
  assert.equal(factory.castDownload(actor),actor);assert.deepEqual(frames.slice(before),kind==='bubblemaker'?[4]:[4,8]);
  const flags=o=>b[o];
  if(kind==='surprise'){assert.equal(flags(0x365d),1);assert.equal(s.field3674,25);for(const o of[0x3c68,0x3c6c,0x3c70,0x3c74])assert.equal(s['field'+o.toString(16)],0);}
  if(kind==='surpriselid'){assert.deepEqual([flags(0x365d),flags(0x3660)],[1,1]);assert.equal(s.field3670,24);}
  if(kind==='bubblemaker')assert.deepEqual([0x365c,0x365d,0x365e,0x3660].map(flags),[1,1,1,1]);
  if(kind==='bubble'){assert.deepEqual([0x3668,0x3669,0x366a].map(flags),[0,0,0]);assert.equal(s.field3c68,0);assert.equal(s.field3c6c,137);assert.equal(s.flag3c70,0);assert.equal(nativeSurpriseStatics(module).count,1);}
 }
 info.field308=4;const aux=factory.getSprite(module,info,null);assert.equal(heap.bytes(aux).length,8);assert.equal(aux.field0.rva,0x4c80);assert.equal(factory.castDownload(aux),null);world.freeNativePetConstruction(aux);
 info.field308=5;assert.equal(factory.getSprite(module,info,null),null);
 for(const actor of actors)createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);
 assert.equal(nativeSurpriseStatics(module).count,0);world.freeNativePetConstruction(info);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);
});
