import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/marble-vase-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {createNativeMarbleVase}=await import('../../web/petz/native-marble-vase.js');
const {createNativeFamilyRoomToyInitialization}=await import('../../web/petz/native-family-room-toy-initialization.js');
const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
const {createNativeHostSavedObjects}=await import('../../web/petz/native-host-saved-objects.js');
const {createNativeSpriteSeed}=await import('../../web/petz/native-sprite-seed.js');
const {createNativeSceneMembership}=await import('../../web/petz/native-scene-membership.js');
const {constructNativeSpriteReference,createNativeReferenceLink}=await import('../../web/petz/native-reference-link.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const module=inventory.find(r=>r.container==='Toyz/Marble Vase.toy');
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[],world={...heap.hostServices,nextRandom:()=>0,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeMarbleVaseStackBytes:(_a,n)=>{const b=new Uint8Array(n).fill(0xa5);frames.push(b);return b;}};
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=10134;return{heap,world,info,frames,api:createNativeFamilyRoomToyFactory(world,heap)};
}
test('Vase actual factory builds original sized owner, moved head and all auxiliary selectors',()=>{
 const f=fixture(),a=f.api.getSprite(module,f.info,null),s=a.execution;
 assert.equal(nativeFamilyRoomToyKind(s.field0),'vase');assert.equal(nativeFamilyRoomToyKind({...s.field0}),null);assert.equal(f.heap.bytes(a).length,0x3c84);assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva,s.field3c78.field0.rva],[0x34b0,0x347c,0x346c,0x345c]);
 assert.deepEqual(f.frames.map(b=>b.length),[8]);assert.equal(new DataView(f.frames[0].buffer).getInt32(0,true),1);assert.equal(f.heap.resolvePointer(new DataView(f.frames[0].buffer).getUint32(4,true)).execution,s);
 assert.deepEqual([s.flag365c,s.flag365d,s.flag365e,s.flag3660,s.field366c,s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[1,1,0,1,5,0,0,0,0]);
 for(let i=1;i<=4;i++){f.info.field308=i;const x=f.api.getSprite(module,f.info,null);assert.equal(x.field0.rva,0x37b8);assert.equal(f.heap.bytes(x).length,8);f.world.freeNativePetConstruction(x);}
 const ref=constructNativeSpriteReference({});ref.fieldc=a;createNativeReferenceLink(f.world).link(ref,s.field3c78);createNativeActorDeletion(f.world).invoke(a,s.field0,0,1);assert.equal(ref.fieldc,null);assert.deepEqual(f.frames.map(b=>b.length),[8,4]);f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Vase constructor typed failure releases borrowers registered by the base callback',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(0x3c84),reference=constructNativeSpriteReference({}),error=Object.assign(Error('base failure'),{nativeCode:3});let head;
 f.world.constructNativeScriptSprite=actor=>{head=actor.execution.field3c78;reference.fieldc=actor;createNativeReferenceLink(f.world).link(reference,head);throw error;};
 assert.throws(()=>createNativeFamilyRoomToyConstruction(f.world).construct(raw,module),e=>e===error);assert.equal(reference.fieldc,null);assert.equal(reference.field4,reference);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.world.freeNativePetConstruction(raw);f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.diagnostics().heapAllocations,0);
});

test('Vase initialized geometry uses the complete native dispatcher and clears its dirty flag',()=>{
 const f=fixture(),a=f.api.getSprite(module,f.info,null),s=a.execution;
 Object.assign(s,{field140:100,field144:100,field148:160,field14c:190,flag3bcc:1});
 createNativeFamilyRoomToyInitialization(f.world).invoke(a,s.field0,0x1ac,1);
 assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[110,100,150,120]);assert.equal(s.flag3bcc,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 createNativeActorDeletion(f.world).invoke(a,s.field0,0,1);f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.diagnostics().heapAllocations,0);
});

test('Vase positions a canonical flower through inherited Seed geometry and grab clipping',()=>{
 const f=fixture(),a=f.api.getSprite(module,f.info,null),s=a.execution;
 f.info.field308=1;const flower=f.api.getSprite(inventory.find(r=>r.container==='Toyz/Daisy Seeds.toy'),f.info,null),plant=flower.execution;
 Object.assign(s,{field3c68:100,field3c6c:100,field3c70:150,field3c74:120});
 Object.assign(plant,{field140:10,field144:20,field148:50,field14c:70});
 createNativeMarbleVase(f.world).position(a,flower,1);
 assert.deepEqual([plant.field140,plant.field144,plant.field148,plant.field14c],[85,75,125,125]);
 const h=f.heap.bytes(flower,0x3bb0,16),d=new DataView(h.buffer,h.byteOffset,h.length);assert.deepEqual([0,4,8,12].map(o=>d.getInt32(o,true)),[85,75,125,120]);
 const invoke=createNativeToyUpdateVirtuals(f.world);invoke(flower,plant.field0,0x218,1);invoke(flower,plant.field0,0x17c,1);assert.equal(plant.flag3667,1);assert.equal(plant.flag366a,1);
 createNativeActorDeletion(f.world).invoke(flower,plant.field0,0,1);createNativeActorDeletion(f.world).invoke(a,s.field0,0,1);f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('saved Vase contents call their own Host admission after restored Seed initialization',()=>{
 const f=fixture(),a=f.api.getSprite(module,f.info,null),host=a.execution.field3430;
 f.info.field308=1;const flower=f.api.getSprite(inventory.find(r=>r.container==='Toyz/Daisy Seeds.toy'),f.info,null),s=flower.execution;
 Object.assign(a.execution,{field3c68:100,field3c6c:100,field3c70:150,field3c74:120});host.flag8=1;host.field9.set(new TextEncoder().encode('Vase\0'));
 Object.assign(f.world,{resolveReferenceLinkHead:(actor,offset)=>actor.execution['field'+offset.toString(16)],getNativeHostLoadStackBytes:n=>new Uint8Array(n).fill(0xa5),global66a810:{field4:{fieldc:null},field4c:null,field50:0},notifyNativeSceneMembership(){},notifyNativeActorSceneMembership(){},dispatchNativeAlpoDrawPoint(){},readNativeHostOption:(_h,_k,c)=>{c.field0=1;},readNativeHostSavedOption:(_o,_k,out)=>{const b=f.heap.bytes(out),d=new DataView(b.buffer,b.byteOffset,b.length);b.set(new TextEncoder().encode('\\Resource\\Toyz\\Daisy Seeds.toy\0'));b.set(new TextEncoder().encode('Daisy\0'),0x104);d.setInt16(0x20c,132,true);return true;},loadNativeHostToyDownload:()=>flower,ensureNativeHostLoadedAlpoId(){},loadNativeHostNestedObjects(){},invokeNativeHostLoadToyVirtual:(_a,_t,slot)=>{if(slot===0x2d8){createNativeSpriteSeed(f.world).setLive(flower);Object.assign(s,{field140:10,field144:20,field148:50,field14c:70});}}});
 createNativeHostSavedObjects(f.world).load(host);
 assert.equal(s.field3b64,host);assert.equal(host.field114,1);assert.equal(s.flag3c68,0);assert.equal(s.flag3c70,0,'Vase Host admission must undo Seed restore SetLive');assert.equal(s.flag3667,1);assert.equal(s.flag366a,1);assert.equal(s.field3bbc,120);assert.equal(f.heap.stackDiagnostics().frames,0);
 createNativeSceneMembership(f.world).remove(host,flower);assert.equal(f.heap.readPointer(host.field110,0),null);createNativeActorDeletion(f.world).invoke(flower,s.field0,0,1);
 host.flag8=0;createNativeActorDeletion(f.world).invoke(a,a.execution.field0,0,1);f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.diagnostics().heapAllocations,0);
});
