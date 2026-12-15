import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetEventInsertion,nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeNullSprite:()=>null},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field3b64={field0:NATIVE_AREA_TABLES.root};const vector=actor.execution.field4b48;vector.field0=world.allocateNativePetConstruction(1);vector.field4=0;vector.field8=0;const raw=world.allocateNativePetConstruction(16),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12])views.pointers.add(n);const head=views.record(0,16);head.field0={address:0x5a76ac};head.field4=head;head.field8=head;const target={field130:{field4:0},head};world.resolveReferenceLinkHead=t=>t.head;return{heap,world,actor,vector,target,head,api:createNativePetEventInsertion(world)};}
function ring(h){let n=0;for(let r=h.field4;r!==h;r=r.field4){assert.equal(r.field4.field8,r);assert.ok(++n<25);}return n;}
test('temporary event links keep live aliases and independent storage during nested removal',()=>{
 const f=fixture(),{heap,actor,target,head,api}=f;
 target.execution={field3694:4000};
 const captured=[],counts=[];
 f.world.resolveReferenceLinkHead=()=>{
  counts.push(ring(head));
  for(let link=head.field4;link!==head;link=link.field4){
   assert.equal(link.field0c,target);
   assert.equal(Object.create(link).fieldc,target);
   assert.equal(heap.resolvePointer(heap.token(link)),link);
  }
  return head;
 };
 f.world.invokeNativePetEventOwnerVirtual=()=>{
  const link=head.field4,raw=heap.owner(link);
  captured.push(link);
  assert.equal(ring(head),2*captured.length);
  assert.equal(raw.byteLength,104);
  const offset=link.backing.byteOffset-raw.byteOffset;
  assert.ok(offset===8||offset===24);
  const token=heap.token(target);
  assert.equal(new DataView(raw.buffer,raw.byteOffset).getUint32(offset+12,true),token);
  heap.writePointer(raw,offset+12,null);
  assert.equal(link.fieldc,null);
  link.fieldc=target;
  assert.equal(link.field0c,target);
  if(captured.length===1){
   api.insert(actor,11,target,target);
   assert.equal(head.field4,link);
   assert.equal(ring(head),2);
   assert.throws(()=>captured[1].fieldc,/not been freed/);
  }else assert.notEqual(raw,heap.owner(captured[0]));
 };
 api.insert(actor,11,target,target);
 assert.deepEqual(counts,[0,1,2,3,4,5,2,3,4,5,6,7]);
 assert.equal(ring(head),0);
 assert.equal(heap.stackDiagnostics().frames,0);
 assert.throws(()=>captured[0].fieldc,/not been freed/);
});
test('event11 retires six temporary references without allocating splice results',()=>{
 const f=fixture(),splice=Array.prototype.splice;
 f.target.execution={field3694:4000};
 let removedArrays=0,liveAtDispatch;
 f.world.invokeNativePetEventOwnerVirtual=()=>{liveAtDispatch=ring(f.head);};
 try{
  Array.prototype.splice=function(...args){
   if(args.length===2&&args[1]===1&&this[0]?.fieldc===f.target)removedArrays++;
   return Reflect.apply(splice,this,args);
  };
  f.api.insert(f.actor,11,f.target,f.target);
 }finally{Array.prototype.splice=splice;}
 assert.equal(liveAtDispatch,2);
 assert.equal(removedArrays,0);
 assert.equal(ring(f.head),0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('event insertion owns references, deduplicates exact triples and grows actual40-byte rows',()=>{const f=fixture();f.api.insert(f.actor,21,f.target,null);assert.equal(f.vector.field4,1);assert.equal(ring(f.head),1);const old=f.vector.field0;f.api.insert(f.actor,21,f.target,null);assert.equal(f.vector.field0,old);f.api.insert(f.actor,22,f.target,null);assert.equal(f.vector.field4,2);assert.equal(f.vector.field8,2);assert.equal(ring(f.head),2);assert.deepEqual([0,1].map(i=>nativePetEventRow(f.vector.field0,i).field4),[21,22]);assert.equal(f.heap.stackDiagnostics().frames,0);for(let i=0;i<2;i++)f.api.destroy(nativePetEventRow(f.vector.field0,i));assert.equal(ring(f.head),0);});
test('first retired event slot is reused without count or allocation change',()=>{const f=fixture();f.api.insert(f.actor,21,null,null);nativePetEventRow(f.vector.field0).field4=-1;const old=f.vector.field0;f.api.insert(f.actor,22,f.target,null);assert.equal(f.vector.field0,old);assert.equal(f.vector.field4,1);assert.equal(nativePetEventRow(old).field4,22);assert.equal(ring(f.head),1);});
test('unattached owner rejects after real temporary ownership and retires all references',()=>{const f=fixture();f.actor.execution.field3b64=null;let peak=0;f.world.resolveReferenceLinkHead=t=>{peak=Math.max(peak,ring(f.head));return t.head;};f.api.insert(f.actor,21,f.target,f.target);assert.ok(peak>=5);assert.equal(ring(f.head),0);assert.equal(f.vector.field4,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('event allocation failure preserves published capacity and original allocation with native cleanup',()=>{const f=fixture(),old=f.vector.field0,state={};f.world.allocateNativePetConstruction=()=>null;f.world.getRawMemoryErrorState=()=>state;f.world.reportRawMemoryDiagnostic=()=>{};assert.throws(()=>f.api.insert(f.actor,21,f.target,null),e=>e.nativeCode===1);assert.equal(f.vector.field8,1);assert.equal(f.vector.field0,old);assert.equal(f.vector.field4,0);assert.equal(ring(f.head),0);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('event11 sets dirty flag and passes captured target ID without requiring Area attachment',()=>{const f=fixture();f.actor.execution.field3b64=null;f.target.execution={field3694:-7};let called=0;f.world.invokeNativePetEventOwnerVirtual=(a,t,slot,target,id)=>{called++;assert.equal(a,f.actor);assert.equal(t,a.execution.field0);assert.equal(slot,0x508);assert.equal(target,f.target);assert.equal(id&65535,65529);assert.equal(a.execution.flag4b54,1);assert.equal(ring(f.head),1);};f.api.insert(f.actor,11,f.target,null);assert.equal(called,1);assert.equal(f.vector.field4,0);assert.equal(ring(f.head),0);});
test('ordinary platform failure retains reached automatic event while native failure retires it',()=>{for(const native of[false,true]){const f=fixture();f.target.execution={field3694:1};f.world.invokeNativePetEventOwnerVirtual=()=>{throw Object.assign(Error('event'),native?{nativeCode:7}:{});};assert.throws(()=>f.api.insert(f.actor,11,f.target,null),/event/);assert.equal(f.actor.execution.flag4b54,1);assert.equal(ring(f.head),native?0:1);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}});
