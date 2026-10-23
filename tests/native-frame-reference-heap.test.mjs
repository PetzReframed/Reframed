import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {copyNativeBallStateRaw} from '../web/native-frame-reference.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../web/native-reference-link.js';
function fixture(count){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),allocate=heap.hostServices.allocateNativePetConstruction;
 const row=()=>{const raw=allocate(Math.max(1,count*16)),views=createNativeHeapRecordViews(heap,raw);for(const n of [0,4,8,12])views.pointers.add(n);return {raw,ref:count?constructNativeSpriteReference(views.record(0,16)):null};};
 const make=()=>{const state={};for(let i=0;i<0x134;i+=4)state['field'+i.toString(16)]=0;const r=row();state.fielde4={field0:r.raw,field4:count,field8:count,fieldc:constructNativeSpriteReference({})};return {state,...r};};
 return {heap,source:make(),destination:make()};
}
test('empty shared malloc storage copies BallState without dereferencing absent rows',()=>{
 const f=fixture(0),retained=f.destination.state.fielde4;f.source.state.fielda0=73;
 copyNativeBallStateRaw(f.destination.state,0,f.source.state,0,{});
 assert.equal(f.destination.state.fielda0,73);assert.equal(f.destination.state.fielde4,retained);assert.equal(retained.field0,f.destination.raw);
});
test('nonempty shared rows retain actual target links and self-assignment preserves them',()=>{
 const f=fixture(1),head={};head.field4=head;head.field8=head;
 const target={field130:{field4:0}},world={resolveReferenceLinkHead:()=>head},links=createNativeReferenceLink(world);
 world.assignBallStateReference=(ref,resource)=>{assert.equal(resource,target);links.assign(ref,resource);};links.assign(f.source.ref,target);
 copyNativeBallStateRaw(f.destination.state,0,f.source.state,0,world);
 assert.equal(f.destination.ref.fieldc,target);assert.equal(f.heap.readPointer(f.destination.raw,12),target);
 assert.equal(head.field4.field4.field4,head);
 copyNativeBallStateRaw(f.destination.state,0,f.destination.state,0,world);
 assert.equal(head.field4.field4.field4,head);links.destroy(f.source.ref,0);links.destroy(f.destination.ref,0);assert.equal(head.field4,head);
});
