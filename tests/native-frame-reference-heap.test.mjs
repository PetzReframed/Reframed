import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from '../web/native-actor-storage.js';
import {copyNativeBallStateRaw,clearNativeBallStateRaw,createNativeFrameReference} from '../web/native-frame-reference.js';
import {createNativeScriptSpriteConstruction} from '../web/native-script-sprite-construction.js';
import {createNativeScriptAttachmentCore} from '../web/native-script-attachment-core.js';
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

function actors(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},make=()=>{const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x343c),'script');createNativeScriptSpriteConstruction(actor,world).construct(1);return actor;};
 const source=make(),target=make();return{heap,world,source,target,core:createNativeScriptAttachmentCore(world),frame:createNativeFrameReference(source,world)};
}
test('shared frame advance copies all eight real attachment rows and embedded reference, preserving capacity and ring ownership on clear',()=>{
 const f=actors(),s=f.source.execution,head=f.target.execution.field3430;
 f.core.ballAttach(f.source,f.target,0,7);f.core.ballAttach(f.source,f.target,1,0);const current=s.field329c,prior=s.field3168,currentRows=f.heap.owner(current.field0);
 assert.equal(f.heap.bytes(current.field0).length,16);f.frame.advanceToNextBallState(true);
 assert.equal(prior.field4,8);assert.equal(prior.field8,8);const priorRows=f.heap.owner(prior.field0);assert.notEqual(priorRows,currentRows);
 for(let i=0;i<8;i++)assert.equal(f.heap.readPointer(priorRows,i*16+12),i===7?f.target:null);
 assert.equal(prior.fieldc.fieldc,f.target);assert.equal(current.fieldc.fieldc,f.target);
 let links=0;for(let row=head.field4;row!==head;row=row.field4){links++;assert.ok(links<10);}assert.equal(links,4);
 f.core.clearBall(f.source);assert.equal(prior.field4,8);clearNativeBallStateRaw(s,0x3084,f.world);assert.equal(prior.field4,0);assert.equal(prior.field8,8);assert.equal(f.heap.owner(prior.field0),priorRows);assert.equal(head.field4,head);
});
test('shared frame advance grows an existing retained array and detaches its relocated references before shrinking',()=>{
 const f=actors(),s=f.source.execution;f.core.ballAttach(f.source,f.target,0,0);f.frame.advanceToNextBallState(false);const old=f.heap.owner(s.field3168.field0);
 f.core.ballAttach(f.source,f.target,0,7);f.frame.advanceToNextBallState(false);assert.throws(()=>f.heap.bytes(old),/freed/);assert.equal(s.field3168.field4,8);
 f.core.clearBall(f.source);f.frame.advanceToNextBallState(false);assert.equal(s.field3168.field4,0);assert.equal(s.field3168.field8,8);assert.equal(f.target.execution.field3430.field4,f.target.execution.field3430);
});
test('shared frame hooks remain live and retain the original world receiver',()=>{
 const f=actors();f.core.ballAttach(f.source,f.target,0,2);let calls=0;
 f.world.ballStateCapacity=function(list,count){assert.equal(this,f.world);assert.equal(count,3);calls++;return 5;};
 f.frame.advanceToNextBallState(false);assert.equal(calls,1);assert.equal(f.source.execution.field3168.field8,5);
});
