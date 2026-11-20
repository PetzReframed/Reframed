import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeReferenceHeadDestruction,NATIVE_REFERENCE_HEAD_VTABLE} from '../../web/petz/native-reference-head-destruction.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},links=createNativeReferenceLink(world);
 function record(size){const raw=world.allocateNativePetConstruction(size),v=createNativeHeapRecordViews(heap,raw);for(let i=0;i<size;i+=4)v.pointers.add(i);return v.record(0,size);}
 const head=record(12);head.field0=NATIVE_REFERENCE_HEAD_VTABLE;head.field4=head;head.field8=head;
 function append(table=NATIVE_SPRITE_REFERENCE_LINK_VTABLE){const row=record(16);row.field0=table;row.field4=row;row.field8=row;row.fieldc=head;links.link(row,head);return row;}
 return{heap,world,head,links,append,api:createNativeReferenceHeadDestruction(world)};
}

test('dying owner head unlinks shared references without freeing clients or clearing base-only payloads',()=>{
 const f=fixture(),base=f.append(NATIVE_REFERENCE_LINK_BASE_VTABLE),sprite=f.append(),utility=f.append(NATIVE_PET_CONSTRUCTION_VTABLES.reference4ad0),before=f.heap.diagnostics().heapAllocations;
 f.api.destroy(f.head);assert.equal(f.head.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);
 assert.equal(sprite.fieldc,null);assert.equal(utility.fieldc,null);assert.equal(base.fieldc,f.head);
 for(const row of [base,sprite]){assert.equal(row.field4,row);assert.equal(row.field8,row);}
 assert.equal(f.heap.diagnostics().heapAllocations,before);
});

test('callback insertion is consumed through the live head rather than a captured next reference',()=>{
 const f=fixture(),old=f.append(),foreign=f.append({address:123});let inserted;
 f.world.unlinkReferenceLink=(row,table)=>{assert.equal(row,foreign);assert.equal(table.address,123);f.links.detach(row);row.fieldc=null;inserted=f.append();};
 f.api.destroy(f.head);assert.equal(old.fieldc,null);assert.equal(inserted.fieldc,null);assert.equal(foreign.fieldc,null);assert.equal(f.head.field4,f.head);
});

test('native virtual failure detaches the head alone; host contract failures retain the exact prefix',()=>{
 for(const native of [false,true]){
  const f=fixture(),later=f.append(),first=f.append({address:456}),failure=Object.assign(Error('unlink'),native?{nativeCode:7}:{});
  f.world.unlinkReferenceLink=()=>{throw failure;};assert.throws(()=>f.api.destroy(f.head),e=>e===failure);
  assert.equal(f.head.field0,native?NATIVE_REFERENCE_LINK_BASE_VTABLE:NATIVE_REFERENCE_HEAD_VTABLE);
  assert.equal(f.head.field4,native?f.head:first);assert.equal(first.fieldc,f.head);assert.equal(later.fieldc,f.head);
  if(native){assert.equal(first.field8,later);assert.equal(later.field4,first);}
 }
});

test('unknown vtable identities are not guessed from a numeric address',()=>{
 const f=fixture();f.append({address:NATIVE_SPRITE_REFERENCE_LINK_VTABLE.address});
 assert.throws(()=>f.api.destroy(f.head),/unknown virtual unlink/);
});

test('actual static Case observer is cleared by owner-head deletion and later CRT retirement remains balanced',async()=>{
 const {createNativeCaseStartup}=await import('../../web/petz/native-case-startup.js'),{NATIVE_CASE_REFERENCE_TABLE}=await import('../../web/petz/native-pet-startup-world-references.js');const f=fixture(),storage=f.world.allocateNativePetConstruction(16),exits=[];f.world.registerNativeExitHandler=fn=>exits.push(fn);f.world.resolveReferenceLinkHead=()=>f.head;const startup=createNativeCaseStartup(f.world,storage);startup.initialize();const target={field130:{field4:0}};startup.publish(target);assert.equal(startup.reference.field0,NATIVE_CASE_REFERENCE_TABLE);assert.equal(f.world.global66ab54,target);const allocations=f.heap.diagnostics().heapAllocations;
 f.api.destroy(f.head);assert.equal(f.world.global66ab54,null);assert.equal(startup.reference.field4,startup.reference);assert.equal(startup.reference.field8,startup.reference);assert.equal(f.heap.diagnostics().heapAllocations,allocations);exits[0]();assert.equal(startup.reference.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(f.heap.diagnostics().heapAllocations,allocations);
});

test('actual controller Mouse observer clears payload while its vector remains owned until CRT exit',async()=>{
 const {createNativeWorldControllerConstruction}=await import('../../web/petz/native-world-controller-construction.js');const f=fixture(),exits=[],controller=createNativeWorldControllerConstruction(f.world);f.world.registerNativeExitHandler=fn=>exits.push(fn);controller.initializeStatic(f.heap.registerStaticStorage(new Uint8Array(12)));controller.construct(f.world.allocateNativePetConstruction(4));const vector=f.world.global66a7c0,row=controller.refAt(vector,0);row.fieldc=f.head;f.links.link(row,f.head);const allocations=f.heap.diagnostics().heapAllocations;
 f.api.destroy(f.head);assert.equal(row.fieldc,null);assert.equal(row.field4,row);assert.equal(row.field8,row);assert.equal(f.heap.diagnostics().heapAllocations,allocations);assert.equal(f.world.global66a7c0,vector);exits[0]();assert.equal(f.world.global66a7c0,null);assert.equal(f.heap.diagnostics().heapAllocations,allocations-1);
});

test('Oberon references (5b5fec, slot0 406470) unlink like sprite references when their owner head dies',async()=>{
 const {NATIVE_OBERON_REFERENCE_VTABLE}=await import('../../web/petz/native-oberon-construction.js');
 const f=fixture(),oberon=f.append(NATIVE_OBERON_REFERENCE_VTABLE);
 f.api.destroy(f.head);assert.equal(oberon.fieldc,null);assert.equal(oberon.field4,oberon);assert.equal(f.head.field4,f.head);
});

test('ScriptSprite references (5aa8d0, slot0 406470) unlink like sprite references when their owner head dies',async()=>{
 const {NATIVE_SCRIPT_REFERENCE_LINK_VTABLE}=await import('../../web/petz/native-reference-link.js');
 const f=fixture(),script=f.append(NATIVE_SCRIPT_REFERENCE_LINK_VTABLE);
 f.api.destroy(f.head);assert.equal(script.fieldc,null);assert.equal(script.field4,script);assert.equal(f.head.field4,f.head);
});


test('inline head retirement keeps the head table and consumes callback insertions without running the base destructor',()=>{
 const f=fixture(),old=f.append(),foreign=f.append({address:123});let inserted;
 f.world.unlinkReferenceLink=row=>{f.links.detach(row);row.fieldc=null;inserted=f.append();};
 const allocations=f.heap.diagnostics().heapAllocations;f.api.retire(f.head);
 assert.equal(f.head.field0,NATIVE_REFERENCE_HEAD_VTABLE);assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);
 for(const row of [old,foreign,inserted])assert.equal(row.fieldc,null);
 assert.equal(f.heap.diagnostics().heapAllocations,allocations+1);
 f.links.destroy(f.head,0);assert.equal(f.head.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);
});

test('inline retirement leaves native and host failure prefixes for its caller-owned unwind',()=>{
 for(const native of [false,true]){
  const f=fixture(),later=f.append(),first=f.append({address:456}),failure=Object.assign(Error('unlink'),native?{nativeCode:7}:{});
  f.world.unlinkReferenceLink=()=>{throw failure;};assert.throws(()=>f.api.retire(f.head),e=>e===failure);
  assert.equal(f.head.field0,NATIVE_REFERENCE_HEAD_VTABLE);assert.equal(f.head.field4,first);assert.equal(first.fieldc,f.head);assert.equal(later.fieldc,f.head);
  f.links.destroy(f.head,0);assert.equal(f.head.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(f.head.field4,f.head);
 }
});
