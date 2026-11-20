import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionAreaInitialization} from '../../web/petz/native-adoption-area-initialization.js';
import {createNativeLedgeDestruction} from '../../web/petz/native-ledge-destruction.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},ledge=createNativeAdoptionAreaInitialization(world).constructLedge(world.allocateNativePetConstruction(48),{field0:0,field4:0,field8:20,fieldc:30},1,1);return{heap,world,ledge,api:createNativeLedgeDestruction(world)};}
test('actual constructed Ledge frees vector and retires borrowed references before optional owner',()=>{for(const flags of [0,1]){const f=fixture(),ref=constructNativeSpriteReference({});ref.fieldc=f.ledge;createNativeReferenceLink(f.world).link(ref,f.ledge);f.api.invoke(f.ledge,f.ledge.field0,8,flags);assert.equal(ref.fieldc,null);assert.equal(f.heap.diagnostics().heapAllocations,flags?0:1);if(!flags)f.world.freeNativePetConstruction(f.ledge);}});
test('Ledge captures row range but reloads backing for free',()=>{const f=fixture(),s=f.ledge,old=s.field1c;f.world.freeNativePetConstruction(old);const rows=f.world.allocateNativePetConstruction(32),replacement=f.world.allocateNativePetConstruction(1);s.field1c=rows;s.field20=2;for(const n of [0,16])f.heap.writePointer(rows,n,{});const seen=[];f.world.invokeNativeLedgeReferenceDestructor=(ref,table,slot,flags)=>{seen.push(f.heap.bytes(ref).byteOffset-f.heap.bytes(rows).byteOffset);assert.equal(slot,8);assert.equal(flags,0);s.field20=0;s.field1c=replacement;};f.api.invoke(s,s.field0,8,1);assert.deepEqual(seen,[0,16]);assert.throws(()=>f.heap.bytes(replacement),/freed/);f.world.freeNativePetConstruction(rows);assert.equal(f.heap.diagnostics().heapAllocations,0);});
test('native row failure retires head only, host failure retains reached ownership',()=>{for(const nativeCode of [undefined,7]){const f=fixture(),s=f.ledge,observer=constructNativeSpriteReference({});observer.fieldc=s;createNativeReferenceLink(f.world).link(observer,s);f.world.freeNativePetConstruction(s.field1c);s.field1c=f.world.allocateNativePetConstruction(16);s.field20=1;f.heap.writePointer(s.field1c,0,{});const error=Object.assign(Error('row'),{nativeCode});f.world.invokeNativeLedgeReferenceDestructor=()=>{throw error;};assert.throws(()=>f.api.invoke(s,s.field0,8,1),e=>e===error);assert.equal(observer.fieldc,nativeCode?null:s);assert.equal(f.heap.diagnostics().heapAllocations,2);}});

test('canonical populated rows detach from actual actor head while ledge head retires its independent borrowers',()=>{const f=fixture();Object.assign(f.world,{getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field4c:null,field50:0}});const actor=createNativePetUtilitySprites(null,f.world).construct(f.world.allocateNativePetConstruction(0x3c6c),1),head=actor.execution.field3c60;f.world.freeNativePetConstruction(f.ledge.field1c);const raw=f.world.allocateNativePetConstruction(32),views=createNativeHeapRecordViews(f.heap,raw);for(let n=0;n<32;n+=4)views.pointers.add(n);const rows=[0,16].map(n=>constructNativeSpriteReference(views.record(n,16)));const links=createNativeReferenceLink(f.world);for(const row of rows){row.fieldc=actor;links.link(row,head);}f.ledge.field1c=raw;f.ledge.field20=2;const borrower=constructNativeSpriteReference({});borrower.fieldc=f.ledge;links.link(borrower,f.ledge);f.api.invoke(f.ledge,f.ledge.field0,8,1);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(borrower.fieldc,null);assert.ok(f.heap.bytes(actor).length>0);assert.throws(()=>f.heap.bytes(raw),/freed/);});
test('foreign populated row table remains explicit and leaves vector/head ownership unchanged',()=>{const f=fixture();f.world.freeNativePetConstruction(f.ledge.field1c);const raw=f.world.allocateNativePetConstruction(16);f.heap.writePointer(raw,0,{address:0x5b57ec});f.ledge.field1c=raw;f.ledge.field20=1;assert.throws(()=>f.api.invoke(f.ledge,f.ledge.field0,8,1),/invokeUnknownNativeLedgeReferenceDestructor/);assert.equal(f.heap.diagnostics().heapAllocations,2);});

import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeAlpoPhysicsArea,NATIVE_LEDGE_REFERENCE_TABLE} from '../../web/petz/native-alpo-physics-area.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';
test('Ledge deletion clears actual pet ledge borrowers without freeing their owners',()=>{
 for(const prepublished of [false,true]){
  const f=fixture();if(prepublished)f.heap.token(Object.freeze({address:0x5b5a3c}));
  const pet=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),refs=[pet.execution.field495c,pet.execution.field4bb0],physics=createNativeAlpoPhysicsArea(f.world);
  for(const [i,ref]of refs.entries()){ref.field0=i?NATIVE_LEDGE_REFERENCE_TABLE:NATIVE_PET_CONSTRUCTION_VTABLES.reference495c;ref.field4=ref;ref.field8=ref;ref.fieldc=null;physics.assign(ref,f.ledge);}
  f.api.invoke(f.ledge,f.ledge.field0,8,1);
  for(const ref of refs){assert.equal(ref.fieldc,null);assert.equal(ref.field4,ref);assert.equal(ref.field8,ref);}
  assert.equal(f.heap.bytes(pet).length,0x4be4);assert.equal(f.heap.diagnostics().heapAllocations,1);f.world.freeNativePetConstruction(pet);assert.equal(f.heap.diagnostics().heapAllocations,0);
 }
});
test('unmounted Ledge reference address clone remains an explicit unknown unlink',()=>{
 const f=fixture(),ref={field0:{...NATIVE_LEDGE_REFERENCE_TABLE},fieldc:f.ledge};ref.field4=ref;ref.field8=ref;createNativeReferenceLink(f.world).link(ref,f.ledge);
 assert.throws(()=>f.api.invoke(f.ledge,f.ledge.field0,8,1),/unknown virtual unlink/);assert.equal(ref.fieldc,f.ledge);
});
