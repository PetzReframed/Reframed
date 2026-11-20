import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWeatherSpriteConstruction,NATIVE_WEATHER_SPRITE_TABLES} from '../../web/petz/native-weather-sprite-construction.js';
import {createNativeWeatherParticles} from '../../web/petz/native-weather-particles.js';
import {createNativeWeatherDestruction} from '../../web/petz/native-weather-destruction.js';
import {createNativeAreaWeather} from '../../web/petz/native-area-weather.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
function fixture(kind){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1})},t=NATIVE_WEATHER_SPRITE_TABLES[kind];
 const before=heap.diagnostics(),actor=createNativeWeatherSpriteConstruction(world).construct(world.allocateNativePetConstruction(t.offset+12),kind,1);
 return{heap,world,actor,t,before,api:createNativeWeatherDestruction(world)};
}
for(const kind of ['rain','snow'])test(`${kind} maker deletes actual Alpo ownership, head and scalar allocation`,()=>{
 const f=fixture(kind);assert.equal(f.api.invoke(f.actor,f.t.root,0,1),f.actor);assert.deepEqual(f.heap.diagnostics(),f.before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
for(const kind of ['rain','snow'])test(`${kind} maker owns particle deletion only when ownership flag is set`,()=>{
 for(const owns of [0,1]){const f=fixture(kind),s=f.actor.execution,particle=createNativeWeatherParticles(f.world).construct(f.world.allocateNativePetConstruction(0x3c84),kind),table=particle.execution.field0;
  f.world.freeNativePetConstruction(s.field3c60);s.field3c60=f.world.allocateNativePetConstruction(8);f.heap.writePointer(s.field3c60,0,particle);f.heap.writePointer(s.field3c60,4,null);s.field3c78=2;s.flag3c6d=owns;
  f.api.invoke(f.actor,f.t.root,0,1);if(!owns){assert.equal(f.heap.bytes(particle).length,0x3c84);f.api.invoke(particle,table,0,1);}assert.deepEqual(f.heap.diagnostics(),f.before);
 }
});
test('child deletion reloads the live count and backing without clearing child cells',()=>{
 const f=fixture('snow'),s=f.actor.execution,a={execution:{field0:{address:1}}},b={execution:{field0:{address:2}}},events=[];
 f.world.freeNativePetConstruction(s.field3c60);const old=f.world.allocateNativePetConstruction(8),next=f.world.allocateNativePetConstruction(8);s.field3c60=old;f.heap.writePointer(old,0,a);f.heap.writePointer(old,4,a);f.heap.writePointer(next,4,b);s.field3c78=3;
 f.world.invokeNativeWeatherDestructionVirtual=(child,table,slot,flags)=>{events.push([child,slot,flags]);if(child===a){s.field3c60=next;s.field3c78=2;}};
 f.api.destroyMaker(f.actor);assert.deepEqual(events,[[a,0,1],[b,0,1]]);assert.equal(f.heap.readPointer(old,0),a);assert.equal(s.field3c78,0);assert.equal(s.field3c60,null);assert.throws(()=>f.heap.bytes(next));
});
test('native child failure unwinds vector and Alpo while preserving outer allocation and head',()=>{
 const f=fixture('rain'),s=f.actor.execution,child={execution:{field0:{address:123}}},error={nativeCode:7};f.world.freeNativePetConstruction(s.field3c60);s.field3c60=f.world.allocateNativePetConstruction(4);f.heap.writePointer(s.field3c60,0,child);s.field3c78=1;
 f.world.invokeUnknownNativeWeatherDestructionVirtual=()=>{throw error;};assert.throws(()=>f.api.invoke(f.actor,f.t.root,0,1),e=>e===error);assert.equal(s.field3c60,null);assert.equal(s.field3c78,1);assert.equal(s.field0.address,0x5aa31c);assert.equal(f.heap.bytes(f.actor).length,f.t.offset+12);assert.equal(s.field3c90.field4,s.field3c90);
});
test('Area controller deletes both canonical makers and clears each pointer after return',()=>{
 const f=fixture('snow'),rain=createNativeWeatherSpriteConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c9c),'rain',1),controller=f.world.allocateNativePetConstruction(0x44);f.heap.writePointer(controller,0,f.actor);f.heap.writePointer(controller,4,rain);
 createNativeAreaWeather(f.world).destroy(controller);assert.equal(f.heap.readPointer(controller,0),null);assert.equal(f.heap.readPointer(controller,4),null);f.world.freeNativePetConstruction(controller);assert.deepEqual(f.heap.diagnostics(),f.before);
});

test('scalar flag0 retires the head and base owners while retaining the outer actor allocation',()=>{
 const f=fixture('snow');f.api.invoke(f.actor,f.t.root,0,0);assert.equal(f.heap.bytes(f.actor).length,0x3c94);assert.equal(f.actor.execution.field3c88.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(f.heap.diagnostics().heapAllocations,f.before.heapAllocations+1);
});
test('vector free failure unwinds only Alpo for native errors, preserving failed vector publication',()=>{
 for(const native of [true,false]){const f=fixture('rain'),s=f.actor.execution,raw=s.field3c60,free=f.world.freeNativePetConstruction,error=native?{nativeCode:9}:Error('host failure');
  f.world.freeNativePetConstruction=p=>{if(p===raw)throw error;return free(p);};assert.throws(()=>f.api.invoke(f.actor,f.t.root,0,1),e=>e===error);assert.equal(s.field3c60,raw);assert.equal(s.field3c78,0);assert.equal(f.heap.bytes(raw).length,1);assert.equal(s.field0.address,native?0x5aa31c:0x5bd2e8);assert.equal(f.heap.bytes(f.actor).length,0x3c9c);
 }
});
