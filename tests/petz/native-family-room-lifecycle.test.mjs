import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeFamilyRoomLifecycle} from '../../web/petz/native-family-room-lifecycle.js';
import {nativeFamilyRoomTables,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
const module=()=>({container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256});
test('Family Room inherits genuine play-scene mode and live GoTo/Exit dispatch',()=>{
 const root=nativeFamilyRoomTables(module()).root,area={field0:root,fieldae8:{}},events=[],world={enterNativeArea4aefd0:a=>{assert.equal(a,area);events.push('enter');},stopNativeDownloadAreaSound48c920:s=>{assert.equal(s,area.fieldae8);events.push('stop');},exitNativeArea4af3c0:a=>{assert.equal(a,area);events.push('exit');}},api=createNativeFamilyRoomLifecycle(world);
 assert.equal(api.invoke(area,root,0x54),2);assert.equal(api.invoke(area,root,0x3c),1);assert.equal(api.invoke(area,root,0x40),1);
 api.invoke(area,root,0x70);api.invoke(area,root,0x74);assert.deepEqual(events,['enter','stop','exit']);
 area.field0={...root};assert.throws(()=>api.invoke(area,root,0x70),/UnknownNativeFamilyRoomLifecycle/);
 assert.throws(()=>api.invoke(area,{...root},0x54),/UnknownNativeFamilyRoomLifecycle/);
});
test('DownloadArea exit preserves sound failure prefix and receiver across child mutation',()=>{
 const root=nativeFamilyRoomTables(module()).root,area={field0:root,fieldae8:{}},error=Object.assign(Error('native sound error'),{nativeCode:5});let exited=false;
 const world={stopNativeDownloadAreaSound48c920:()=>{throw error;},exitNativeArea4af3c0:()=>{exited=true;}},api=createNativeFamilyRoomLifecycle(world);
 assert.throws(()=>api.exit(area),e=>e===error);assert.equal(exited,false);
 world.stopNativeDownloadAreaSound48c920=()=>{area.field0={};area.fieldae8=null;};world.exitNativeArea4af3c0=a=>{assert.equal(a,area);exited=true;};api.exit(area);assert.equal(exited,true);
});

import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
test('Family Room update reloads media flags and retains captured reset callback across weather changes',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=n=>world.allocateNativePetConstruction(n),shell=alloc(8),media=alloc(24),weather=alloc(16),rain=alloc(0x3c94),snow=alloc(0x3c94),rainFilm={},snowFilm={},trace=[];
 rain.execution={field3c24:rainFilm};snow.execution={field3c24:snowFilm};const area={field690:media,field9b8:weather,fieldc78:rain,fieldc74:snow,field9c0:4};heap.bytes(weather)[12]=1;heap.bytes(weather)[13]=1;
 world.getShlGlobals=()=>shell;world.runNativeFamilyRoomBaseAreaUpdate=a=>{assert.equal(heap.bytes(shell)[1],1);assert.equal(a,area);trace.push('base');};
 world.resetNativeFamilyRoomFilmstrip=film=>{trace.push(film);world.resetNativeFamilyRoomFilmstrip=()=>assert.fail('must retain reset import');};
 createNativeFamilyRoomLifecycle(world).update(area,()=>assert.fail('base seam owns traversal'));
 assert.deepEqual(trace,['base',rainFilm,snowFilm,rainFilm,snowFilm]);assert.equal(heap.bytes(rain)[0x3c81],1);assert.equal(heap.bytes(snow)[0x3c60],1);
});

test('default DownloadArea exit stops the actual mixer pool before base Area exit',()=>{for(const mixer of[null,{}]){const events=[],area={fieldae8:{field28:mixer}},lock={},world={getNativeSoundMixerGlobals:()=>({field662070:lock,field65b390:0}),enterCriticalSection:p=>{assert.equal(p,lock);events.push('lock');},leaveCriticalSection:p=>{assert.equal(p,lock);events.push('unlock');},exitNativeArea4af3c0:a=>{assert.equal(a,area);events.push('exit');}};createNativeFamilyRoomLifecycle(world).exit(area);assert.deepEqual(events,mixer?['lock','unlock','exit']:['exit']);}});
