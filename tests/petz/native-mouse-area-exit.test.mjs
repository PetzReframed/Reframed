import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeMouseAreaExit} from '../../web/petz/native-mouse-area-exit.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,global66a810:{field4:{fieldc:null}}},actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),events=[];
 actor.execution.field3d48={field0:{address:123}};
 for(const offset of [0x408,0x4c0,0x578])Object.assign(actor.fudgers['0x'+offset.toString(16)],{field0:2,field8:5,field10:77,field20:99});
 world.invokeNativeMouseAreaExitVirtual=(owner,table,slot,...args)=>events.push([owner,table,slot,...args]);
 return{heap,world,actor,events,api:createNativeMouseAreaExit(world)};
}
test('Area exit resets in source order, preserves current values while zeroing aims, then activates outer state',()=>{
 const f=fixture(),s=f.actor.execution;f.api.exit(f.actor);assert.deepEqual(f.events.map(x=>x.slice(2)),[[0x84,2,5],[0xbc],[0xb4,0],[0xdc,0,0,0,2500,0],[0x20,1]]);assert.equal(f.events.at(-1)[0],s.field3d48);
 for(const offset of [0x408,0x4c0,0x578]){const r=f.actor.fudgers['0x'+offset.toString(16)];assert.deepEqual([r.field8,r.field10,r.field20],[2,0,99]);}
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('later calls reload the live actor table and manager after callbacks',()=>{
 const f=fixture(),replacement={address:456},manager={field0:{address:789}};
 f.world.invokeNativeMouseAreaExitVirtual=(owner,table,slot,...args)=>{f.events.push([owner,table,slot,...args]);if(slot===0x84)f.actor.execution.field0=replacement;if(slot===0xdc)f.actor.execution.field3d48=manager;};
 f.api.exit(f.actor);assert.equal(f.events[0][1],NATIVE_MOUSE_SPRITE_TABLES.root);assert.equal(f.events[1][1],replacement);assert.equal(f.events[3][1],replacement);assert.equal(f.events.at(-1)[0],manager);
});
test('child failure stops before aim writes and canonical suppression publishes its original byte',()=>{
 const f=fixture(),error={nativeCode:7};f.world.invokeNativeMouseAreaExitVirtual=()=>{throw error;};assert.throws(()=>f.api.exit(f.actor),e=>e===error);assert.equal(f.actor.fudgers['0x408'].field10,77);
 delete f.world.invokeNativeMouseAreaExitVirtual;f.api.invoke(f.actor,NATIVE_MOUSE_SPRITE_TABLES.root,0xbc);assert.equal(f.actor.execution.flag3015,1);assert.throws(()=>f.api.invoke(f.actor,{...NATIVE_MOUSE_SPRITE_TABLES.root},0xbc),/invokeUnknown/);
});
test('Mouse reset virtual uses ScriptSprite body without the Pet-only Fudger prelude',()=>{
 const f=fixture();delete f.world.invokeNativeMouseAreaExitVirtual;f.world.resetStackFudger=()=>{throw Error('Pet-only wrapper');};f.actor.execution.field2fc0=17;f.actor.execution.field1d8=23;
 f.api.invoke(f.actor,NATIVE_MOUSE_SPRITE_TABLES.root,0x84,99,5);assert.equal(f.actor.execution.field2fc0,0);assert.equal(f.actor.execution.field1d8,0);
});
