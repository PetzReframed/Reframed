import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeAlpoGrabbed} from '../../web/petz/native-alpo-grabbed.js';
function setup(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global663238:{field120:-100}},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c74),'alpo'),shell={field2f8:100,field2fc:200,field300:90,field304:205},seen=[];world.getShlGlobals=()=>shell;const api=createNativeAlpoGrabbed(world,(_a,_t,slot,out,x,y)=>{seen.push([slot,x,y]);if(slot===0x34){out.field0=-20;out.field4=30;return out;}});return{heap,world,actor,s:actor.execution,shell,seen,api};}
test('direct grabbed placement applies real cursor frame displacement and calls hold setter',()=>{const f=setup();f.s.flag3bac=1;f.world.global663238.field120=302;f.api.run(f.actor);assert.deepEqual(f.seen,[[0x40,90,221]]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('relative grab initializes from draw point once, accumulates actual shell deltas and adjusts only output',()=>{const f=setup();f.s.flag3bac=0;f.s.flag3bc0=0;f.world.global663238.field120=320;f.api.run(f.actor);assert.deepEqual(f.seen,[[0x34,undefined,undefined],[0x38,-34,27]]);assert.deepEqual([f.s.field3bc4,f.s.field3bc8,f.s.flag3bc0],[-20,30,1]);f.seen.length=0;f.api.run(f.actor);assert.deepEqual(f.seen,[[0x38,-24,22]]);assert.deepEqual([f.s.field3bc4,f.s.field3bc8],[-10,25]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('negative cursor frames preserve point and original zero rows remain zero',()=>{const f=setup(),p={field0:2147483647,field4:-2147483648};for(const n of[-100,-1,0,299,399]){f.api.adjust({field120:n},p);assert.deepEqual(p,{field0:2147483647,field4:-2147483648});}assert.throws(()=>f.api.adjust({field120:400},p),/table address/);});
test('native thrown error releases grabbed scratch while host errors preserve failure frame',()=>{for(const native of[true,false]){const f=setup(),error=Object.assign(Error('setter'),native?{nativeCode:1}:{});f.s.flag3bac=1;const api=createNativeAlpoGrabbed(f.world,()=>{throw error;});assert.throws(()=>api.run(f.actor),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}});

import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
test('canonical Brush dispatch runs inherited grabbed cursor placement and rejects forged tables',()=>{
 const f=setup(),row=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/Blue Dog Brush.toy');
 const brush=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c74),row);
 brush.execution.flag3bac=1;f.world.global663238.field120=302;
 f.api.invoke(brush,brush.execution.field0,0x1a0);
 assert.deepEqual(f.seen,[[0x40,90,221]]);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.throws(()=>f.api.invoke(brush,{...brush.execution.field0},0x1a0),/invokeUnknownNativeAlpoGrabbedVirtual/);
});

import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
test('constructed Mouse inherited grabbed placement uses real center and hold geometry with balanced scratch',()=>{
 for(const direct of[false,true]){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global663238:{field120:302},getShlGlobals:()=>({field2f8:100,field2fc:200,field300:90,field304:205})},actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),s=actor.execution;Object.assign(s,{field140:0,field144:0,field148:40,field14c:60,field3310:-1,flag3bac:Number(direct),flag3bc0:0});const before=heap.diagnostics();createNativeAlpoGrabbed(world).invoke(actor,NATIVE_MOUSE_SPRITE_TABLES.root,0x1a0);assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],direct?[70,191,110,251]:[-10,21,30,81]);assert.equal(s.flag3bcc,1);assert.equal(heap.stackDiagnostics().frames,0);assert.deepEqual(heap.diagnostics(),before);if(!direct){assert.deepEqual([s.field3bc4,s.field3bc8],[20,30]);createNativeAlpoGrabbed(world).invoke(actor,NATIVE_MOUSE_SPRITE_TABLES.root,0x1a0);assert.deepEqual([s.field3bc4,s.field3bc8],[30,25]);}}
});


import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
test('constructed Case inherited drag moves its rectangle through canonical center and hold setters',()=>{
 for(const direct of[false,true]){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0,global663238:{field120:-1},getShlGlobals:()=>({field2f8:100,field2fc:200,field300:90,field304:205})},actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),s=actor.execution;
 Object.assign(s,{field140:0,field144:0,field148:40,field14c:60,field3310:-1,flag3bac:Number(direct),flag3bc0:0});const before=heap.diagnostics(),api=createNativeAlpoGrabbed(world);
 api.invoke(actor,NATIVE_CASE_TABLES.root,0x1a0);assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],direct?[80,170,120,230]:[0,0,40,60]);
 if(!direct){api.invoke(actor,NATIVE_CASE_TABLES.root,0x1a0);assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[10,-5,50,55]);}
 assert.equal(heap.stackDiagnostics().frames,0);assert.deepEqual(heap.diagnostics(),before);assert.throws(()=>api.invoke(actor,{...NATIVE_CASE_TABLES.root},0x1a0),/invokeUnknownNativeAlpoGrabbedVirtual/);
 }
});
