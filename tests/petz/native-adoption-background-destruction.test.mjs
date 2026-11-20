import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBackgroundConstruction} from '../../web/petz/native-adoption-background-construction.js';
import {createNativeAdoptionBackgroundDestruction} from '../../web/petz/native-adoption-background-destruction.js';
import {nativeAdoptionLostPetReferenceTable} from '../../web/petz/native-adoption-lost-pets.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {nativeAdoptionAreaTables} from '../../web/petz/native-download-area-construction.js';
import {createNativeAdoptionAreaLifecycle} from '../../web/petz/native-adoption-area-lifecycle.js';
function fixture(kind='background'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(165)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1})},module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'},make=k=>createNativeAdoptionBackgroundConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),module,k),actor=make(kind);
 return{heap,world,module,make,actor,api:createNativeAdoptionBackgroundDestruction(world)};
}
function replaceVector(f,actor,n){const s=actor.execution;f.world.freeNativePetConstruction(s.field3c60);s.field3c60=f.world.allocateNativePetConstruction(n);f.heap.bytes(s.field3c60).fill(0);return s.field3c60;}
function refs(f,count){const raw=replaceVector(f,f.actor,count*16),v=createNativeHeapRecordViews(f.heap,raw),rows=[];for(let i=0;i<count;i++){for(const d of[0,4,8,12])v.pointers.add(i*16+d);const projected=v.record(i*16,16),r=f.heap.resolvePointer(f.heap.token(projected));if(r!==projected)for(const d of[0,4,8,12])Object.defineProperty(r,`field${d.toString(16)}`,{configurable:true,get:()=>f.heap.readPointer(raw,i*16+d),set:value=>f.heap.writePointer(raw,i*16+d,value)});r.field0=nativeAdoptionLostPetReferenceTable(f.module);r.field4=r;r.field8=r;r.fieldc=null;rows.push(r);}f.actor.execution.field3c64=count;return{raw,rows};}
test('both canonical Adoption children release real inherited ownership and fixed head; background owns post',()=>{
 for(const kind of ['background','post']){const f=fixture(kind),captured=f.actor.execution.field0;if(kind==='background')f.actor.execution.field3c6c=f.make('post');f.actor.execution.field0={address:123};assert.equal(f.api.deleteActor(f.actor,1,captured),f.actor);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('background reference rows detach from surviving observers without deleting the observed owner',()=>{
 const f=fixture(),{rows}=refs(f,2),head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;const links=createNativeReferenceLink(f.world);for(const r of rows)links.link(r,head);f.api.deleteActor(f.actor,1);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('post clears captured child cells but reloads live vector and unsigned count after deletion',()=>{
 const f=fixture('post'),s=f.actor.execution,old=replaceVector(f,f.actor,8),next=f.world.allocateNativePetConstruction(8),a={field0:{}},b={field0:{}},calls=[];f.heap.bytes(next).fill(0);f.heap.writePointer(old,0,a);f.heap.writePointer(old,4,{field0:{}});f.heap.writePointer(next,4,b);s.field3c64=1;
 f.world.invokeNativeAdoptionBackgroundDestructionVirtual=(child,t,slot,flags)=>{calls.push(child);assert.equal(slot,0);assert.equal(flags,1);if(child===a){s.field3c60=next;s.field3c64=2;}else s.field3c64=0;};
 f.api.deleteActor(f.actor,1);assert.deepEqual(calls,[a,b]);assert.equal(f.heap.readPointer(old,0),null);assert.equal(f.heap.diagnostics().heapAllocations,1);f.world.freeNativePetConstruction(old);assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('background reference traversal captures count/backing but frees live backing after callbacks',()=>{
 const f=fixture(),s=f.actor.execution,{raw,rows}=refs(f,2),next=f.world.allocateNativePetConstruction(1),order=[];
 f.world.invokeNativeAdoptionBackgroundDestructionVirtual=(ref,t,slot,flags)=>{assert.equal(slot,8);assert.equal(flags,0);order.push(ref);s.field3c64=0;s.field3c60=next;};
 f.api.deleteActor(f.actor,1);assert.deepEqual(order,rows);assert.equal(f.heap.diagnostics().heapAllocations,1);f.world.freeNativePetConstruction(raw);
});
test('native owned-child failure unwinds vector and base without retrying child or freeing derived allocation',()=>{
 for(const kind of['background','post']){const f=fixture(kind),s=f.actor.execution,error=Object.assign(Error('child'),{nativeCode:7}),child={field0:{}},calls=[];if(kind==='background'){refs(f,1);s.field3c6c=child;}else{const raw=replaceVector(f,f.actor,4);f.heap.writePointer(raw,0,child);s.field3c64=1;}
 f.world.invokeNativeAdoptionBackgroundDestructionVirtual=(target,t,slot)=>{calls.push(slot);if(slot===0)throw error;};assert.throws(()=>f.api.deleteActor(f.actor,1),e=>e===error);assert.deepEqual(calls,kind==='background'?[0,8]:[0]);assert.equal(s.field3c60,null);assert.equal(f.heap.diagnostics().heapAllocations,1);assert.equal(s.field0.address,0x5aa31c);
 }
});
test('reference failure has already left vector unwind state and preserves its allocation',()=>{
 const f=fixture(),{raw}=refs(f,2),error=Object.assign(Error('reference'),{nativeCode:8});let calls=0;f.world.invokeNativeAdoptionBackgroundDestructionVirtual=()=>{calls++;throw error;};assert.throws(()=>f.api.deleteActor(f.actor,1),e=>e===error);assert.equal(calls,1);assert.equal(f.actor.execution.field3c60,raw);assert.equal(f.heap.diagnostics().heapAllocations,2);
});

test('Adoption Area cleanup deletes its background and clears owner after successful return',()=>{const f=fixture(),area={field0:nativeAdoptionAreaTables(f.module).root,fieldc74:f.actor},free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=raw=>{if(raw===f.actor)assert.equal(area.fieldc74,f.actor);return free(raw);};createNativeAdoptionAreaLifecycle(f.world).invoke(area,area.field0,0x90);assert.equal(area.fieldc74,null);assert.equal(f.heap.diagnostics().heapAllocations,0);});
