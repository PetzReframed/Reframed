import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
test('original Pillow, Post and Brush module properties consume exact shared RNG draws and write actual adjective storage',()=>{
 for(const [index,expected]of [[2,{2:22,6:0,7:10,8:100,9:36,10:32,19:78,23:94,24:20,26:21}],[4,{2:22,6:5,7:10,8:100,9:36,10:32,19:78,23:94,24:20,26:21}],[3,{2:23,6:0,7:10,8:100,9:91,10:30,19:38,23:19,24:60,26:16}],[5,{2:6,6:5,7:12,8:41,9:57,10:32,19:19,23:20,24:21,26:22,29:98,31:99}]]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});let draws=0;const world={...heap.hostServices,nextRandom:()=>++draws*4},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory[index]),api=createNativeFamilyRoomToyInitialization(world);
  api.properties(actor,actor.execution.field0,1,null);for(const [key,value]of Object.entries(expected))assert.equal(actor.execution[`field${(0x3ac4+Number(key)*4).toString(16)}`],value,`${index}:${key}`);assert.equal(draws,index===5?9:6);
  api.properties(actor,actor.execution.field0,256,null);assert.equal(draws,index===5?9:6);
 }
});
test('property RNG function and each pre-random virtual table are captured independently',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory[2]),original=actor.execution.field0,foreign={},trace=[];let count=0;
 world.invokeNativeFamilyRoomToyVirtual=(_a,table,slot,index,value)=>trace.push({table,slot,index,value});world.nextRandom=()=>{count++;world.nextRandom=()=>assert.fail('captured RNG must survive replacement');actor.execution.field0=foreign;return count*4;};
 createNativeFamilyRoomToyInitialization(world).properties(actor,original,1,null);
 assert.equal(trace[4].table,original);for(const row of trace.slice(5))assert.equal(row.table,foreign);assert.equal(count,6);
});

import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
test('Clock removal captures each physical query separately and selects actual mounted sequence',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cac),inventory[0]),s=actor.execution,trace=[];
 s.field3c24=world.allocateNativePetConstruction(4);s.flag3666=1;s.field3ad4=-1;s.field3ad8=-1;let queries=0;
 world.invokeNativeToySceneVirtual=(_a,_t,slot,index)=>{if(slot===0x170)return ++queries===1?1:0;if(slot===0x18c)return -1;if(slot===0x21c)return null;assert.fail(String(slot));};
 world.resetNativeToyFilmstrip435b00=()=>trace.push('reset');world.selectNativeToyFilmstrip4351a0=(_f,name)=>trace.push(name);
 createNativeToySceneMembership(world).removedFamily(actor,{},null,null);assert.equal(queries,2);assert.deepEqual(trace,['reset','RestingA']);
});
test('Pillow Case removal retires its reference before playback and clears active flag before base',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory[2]),s=actor.execution,scene={},trace=[],ref={fieldc:{host:scene}},next={},prev={};ref.field4=next;ref.field8=prev;
 s.field3c38=world.allocateNativePetConstruction(4);s.field3c24=world.allocateNativePetConstruction(4);s.flag3666=1;
 world.invokeNativeToyAlpoRemoved=()=>{assert.equal(s.flag3666,0);trace.push('base');};world.getPetStartupCaseReference=()=>ref;world.resetNativeToyFilmstrip435b00=()=>{assert.equal(next.field8,prev);assert.equal(prev.field4,next);trace.push('reset');};world.selectNativeToyFilmstrip4351a0=(_f,name)=>trace.push(name);
 createNativeToySceneMembership(world).removedFamily(actor,scene,0,0);assert.deepEqual(trace,['reset','TakeOutA','GrabbedA','base']);assert.equal(s.flag3666,0);
});

test('Clock geometry selects signed frame minimum and publishes translated live rectangle',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cac),inventory[0]),s=actor.execution,seen=[];
 const film=world.allocateNativePetConstruction(0x150);Object.defineProperty(film,'field112',{value:3});s.field3c24=film;s.field140=100;s.field144=200;s.flag3bcc=1;
 world.getNativeClockGeometryStackBytes=()=>new Uint8Array(20).fill(0xa5);world.findNativeClockFrame=()=>5;
 world.getNativeClockRectangle=(_film,rect,index)=>{seen.push(index);Object.assign(rect,index===3?{field0:10,field4:20,field8:30,fieldc:40}:{field0:13,field4:24,field8:37,fieldc:48});return rect;};
 const api=createNativeFamilyRoomToyInitialization(world);api.clockGeometry(actor,0);
 assert.deepEqual(seen,[3,17]);assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[103,204,127,228]);assert.equal(s.flag3bcc,0);
 api.clockGeometry(actor,256);assert.deepEqual(seen,[3,17]);
});
