import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetStateGaze} from '../../web/petz/native-pet-state-gaze.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const raw=heap.hostServices.allocateNativePetConstruction(0x4be4);
 const actor=createNativeActorStorage(heap,raw,'pet'),s=actor.execution;
 s.field0={address:0x5b7e28};s.field3040=9;s.field3044=77;
 const ref=s.field3378;ref.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;ref.field4=ref;ref.field8=ref;ref.fieldc=null;
 for(const offset of [0x408,0x4c0,0x578,0x910,0x9c8]){
  const f=actor.fudgers[`0x${offset.toString(16)}`];f.field0=0;f.field68=5;f.field30=17;
  f.field14=-80;f.field18=80;f.field50=123;f.field54=456;f.field40=789;f.field44=123;
 }
 const world={resolveReferenceLinkHead:target=>target.head};
 return {heap,raw,actor,s,ref,world,api:createNativePetStateGaze(actor,world)};
}
function resource(){const head={};head.field4=head;head.field8=head;return {field130:{field4:0},head};}
test('disabled gaze resets real fudgers, eye state and active reference ring in shared bytes',()=>{
 const f=fixture(),target=resource();f.ref.fieldc=target;f.ref.field4=target.head;f.ref.field8=target.head;target.head.field4=f.ref;target.head.field8=f.ref;
 f.api.setGaze(0,target,1,2500,0);
 assert.equal(f.ref.fieldc,null);assert.equal(target.head.field4,target.head);assert.equal(target.head.field8,target.head);
 for(const key of ['0x408','0x4c0']){assert.equal(f.actor.fudgers[key].field10,17);assert.equal(f.actor.fudgers[key].field48,123);}
 assert.equal(f.actor.fudgers['0x578'].field10,0);assert.equal(f.actor.fudgers['0x578'].field8,2);
 const data=new DataView(f.raw.buffer,f.raw.byteOffset,f.raw.byteLength);
 assert.equal(data.getInt32(0x303c,true),9);assert.equal(data.getInt32(0x3044,true),77);
 assert.equal(data.getUint8(0x3034),0);assert.equal(data.getInt32(0x3240,true),1);
});
test('enabled target changes detach old ring, apply both aim rates, retain new target and mode',()=>{
 const f=fixture(),a=resource(),b=resource();f.api.setGaze(1,a,4,2500,257);
 assert.equal(f.ref.fieldc,a);assert.equal(a.head.field4,f.ref);assert.equal(f.s.flag3034,1);
 const data=new DataView(f.raw.buffer,f.raw.byteOffset,f.raw.byteLength);
 assert.equal(data.getFloat64(0x408+0x48,true),25);assert.equal(data.getFloat64(0x4c0+0x38,true),5);
 f.api.setGaze(1,b,6,100,0);
 assert.equal(a.head.field4,a.head);assert.equal(b.head.field4,f.ref);assert.equal(f.s.field3044,6);
 const head=b.head.field4;delete f.world.resolveReferenceLinkHead;
 f.api.setGaze(1,b,7,100,0);assert.equal(b.head.field4,head);assert.equal(f.s.field3044,7);
});
test('initial virtual uses captured table, then reloads acuteness and current c4 table',()=>{
 const f=fixture(),first={address:1},second={address:2},events=[];f.s.field0=first;
 f.world.invokeUnknownNativePetStateVirtual=(owner,table,slot,...args)=>{
  events.push([table,slot,...args]);
  if(slot===0xc8){assert.equal(f.s.field303c,9);assert.equal(f.s.flag3034,0);f.s.field3040=15;f.s.field0=second;}
 };
 f.api.setGaze(0,null,0,2500,3);
 assert.deepEqual(events,[[first,0xc8,null],[second,0xc4,null,0]]);
 assert.equal(f.s.field303c,15);assert.equal(f.s.flag3034,3);
});
test('missing target-head service leaves native stores and target assignment before failure',()=>{
 const f=fixture(),target=resource();delete f.world.resolveReferenceLinkHead;
 f.actor.fudgers['0x578'].field10=87;
 assert.throws(()=>f.api.setGaze(1,target,4,2500,0),/resolveReferenceLinkHead/);
 assert.equal(f.ref.fieldc,target);assert.equal(f.s.field3044,4);assert.equal(f.actor.fudgers['0x578'].field10,87);
});
