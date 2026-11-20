import {createNativeFamilyRoomPictureFrame,NATIVE_PICTURE_FRAME_MODULES} from '../../web/petz/native-family-room-picture-frame.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeCaseDropTarget} from '../../web/petz/native-case-drop-target.js';
function setup(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0},actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),source=inventory.find(x=>x.container==='Toyz/White Pillow.toy'),module={container:source.container,sha256:source.sha256},target=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module),s=actor.execution,t=target.execution;s.field140=0;s.field144=0;s.field148=100;s.field14c=100;s.field3de8=10;s.field3dec=10;s.field3df0=90;s.field3df4=90;t.field140=20;t.field144=20;t.field148=40;t.field14c=40;t.field3430.flag8=0;world.getShlGlobals=()=>({field2f8:200,field2fc:200});return{heap,world,actor,target,s,t,api:createNativeCaseDropTarget(world)};}
test('actual Pillow midpoint/flags and Case inventory produce response2 without callbacks',()=>{const f=setup();assert.equal(f.api.accept(f.actor,f.target),2);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('right/bottom edges are excluded; cursor fallback can qualify both rectangles',()=>{const f=setup();f.t.field140=100;f.t.field148=100;assert.equal(f.api.accept(f.actor,f.target),0);f.world.getShlGlobals=()=>({field2f8:10,field2fc:10});assert.equal(f.api.accept(f.actor,f.target),2);});
test('nonmovable target falls back to actual parent Host RTTI and retains current actor identity',()=>{const f=setup();f.t.flag365d=0;f.s.field3b64=f.actor.execution.field3430;let observed;f.world.castNativeHost=(owner,host,type)=>{observed=[owner,host,type];return f.actor;};assert.equal(f.api.accept(f.actor,f.target),1);assert.equal(observed[0],f.actor);assert.equal(observed[1],f.s.field3b64);assert.equal(observed[2],'Area');});
test('bounds callback mutates returned midpoint before native first coordinate loads',()=>{const f=setup();let returned;f.world.invokeNativeCaseDropTargetVirtual=(a,t,slot,out)=>{if(slot===0x34){returned=out;out.field0=30;out.field4=30;return out;}if(slot===0x28){returned.field0=100;return{field0:0,field4:0,field8:100,fieldc:100};}throw Error('must reject');};assert.equal(f.api.accept(f.actor,f.target),0);});
test('pet-child count suppresses inventory acceptance and releases predicate scratch',()=>{const f=setup(),host=f.t.field3430;host.flag8=1;host.field10c=0;host.field114=1;host.field110=f.world.allocateNativePetConstruction(4);const pet=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc));pet.execution.field0={address:0x5b88c0};f.heap.writePointer(host.field110,0,pet);f.world.invokeNativeSceneCandidateActorVirtual=(a,t,slot)=>slot===0x10?1:0;assert.equal(f.api.accept(f.actor,f.target),0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('foreign Case table cannot acquire canonical acceptance by numeric resemblance',()=>{const f=setup();assert.throws(()=>f.api.invoke(f.actor,{...NATIVE_CASE_TABLES.root},0x1a4,f.target),/invokeUnknownNativeCaseDropTargetVirtual/);});

test('all original frame colors qualify for Case storage through shared midpoint, flag and child queries',()=>{
 for(const [container,row]of Object.entries(NATIVE_PICTURE_FRAME_MODULES)){
  const f=setup(),frame=createNativeFamilyRoomPictureFrame(f.world).construct(f.world.allocateNativePetConstruction(0x402c),{container,sha256:row.sha256}),s=frame.execution;
  s.field140=20;s.field144=20;s.field148=40;s.field14c=40;s.field3430.flag8=0;
  assert.equal(f.api.accept(f.actor,frame),2,container);assert.equal(f.heap.stackDiagnostics().frames,0);
  s.flag365d=0;assert.equal(f.api.accept(f.actor,frame),0);
 }
});
