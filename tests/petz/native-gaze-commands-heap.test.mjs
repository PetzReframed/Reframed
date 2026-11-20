import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeGazeCommands} from '../../web/petz/native-gaze-commands.js';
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
test('shared look-forward opcode resets actual fudgers and retires target ring after virtual head update',()=>{
 const f=fixture(),target=resource();f.ref.fieldc=target;f.ref.field4=target.head;f.ref.field8=target.head;target.head.field4=f.ref;target.head.field8=f.ref;
 assert.equal(createNativeGazeCommands(f.actor,f.world).execute(0x4000001e,()=>assert.fail('no operands'),{}),true);
 assert.equal(f.s.field303c,9);assert.equal(f.s.field3240,1);assert.equal(f.s.flag3034,0);
 for(const key of ['0x408','0x4c0','0x910','0x9c8'])assert.equal(f.actor.fudgers[key].field10,0);
 assert.equal(f.ref.fieldc,null);assert.equal(f.ref.field4,f.ref);assert.equal(target.head.field4,target.head);
});
test('look-forward preserves callback order and leaves reference intact when head virtual fails',()=>{
 const f=fixture(),target=resource(),events=[];f.ref.fieldc=target;
 f.world.resetHeadEyes=()=>events.push('reset');f.world.setHeadTarget=()=>{events.push('head');throw Error('native consumer');};
 assert.throws(()=>createNativeGazeCommands(f.actor,f.world).execute(0x4000001e,()=>assert.fail(),{}),/native consumer/);
 assert.deepEqual(events,['reset','head']);assert.equal(f.ref.fieldc,target);
});

test('constructed Mouse look-forward dispatches inherited eyes and head methods with actual fudger storage',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),s=actor.execution;s.field3040=19;s.field303c=2;s.flag3034=1;const before=heap.diagnostics().heapAllocations;for(const key of['0x408','0x4c0','0x910','0x9c8'])actor.fudgers[key].field10=37;assert.equal(createNativeGazeCommands(actor,world).execute(0x4000001e,()=>assert.fail('no operands'),{}),true);assert.equal(s.field303c,19);assert.equal(s.field3240,1);assert.equal(s.flag3034,0);for(const key of['0x408','0x4c0','0x910','0x9c8'])assert.equal(actor.fudgers[key].field10,0);assert.equal(heap.diagnostics().heapAllocations,before);s.field0={address:0x1234};assert.throws(()=>createNativeGazeCommands(actor,world).execute(0x4000001e,()=>assert.fail(),{}),/table 1234 slot c8/);});
