import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {setNativeHauntedHourlyToy,forgetNativeHauntedHourlyToy,nativeHauntedHourlySlotConsumed} from '../../web/petz/native-haunted-mansion-hourly-reference.js';
import {createNativeHauntedMansionConstruction,NATIVE_HAUNTED_MANSION_MODULE_SHA256} from '../../web/petz/native-haunted-mansion-construction.js';
import {createNativeAreaHeadDeletion} from '../../web/petz/native-area-head-deletion.js';
import {createNativeHauntedMansionLifecycle} from '../../web/petz/native-haunted-mansion-lifecycle.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world=heap.hostServices;
 const areaRaw=world.allocateNativePetConstruction(4),area={};heap.bindView(area,areaRaw);
 Object.defineProperty(area,'fieldc78',{get:()=>heap.readPointer(areaRaw,0),set:value=>heap.writePointer(areaRaw,0,value)});
 const makeToy=()=>{const raw=world.allocateNativePetConstruction(4),toy={};heap.bindView(toy,raw);return{raw,toy};};
 return{heap,world,areaRaw,area,makeToy};
}
test('hourly reference clears before retirement even through another view of the same toy',()=>{
 const f=fixture(),gift=f.makeToy(),alias={};f.heap.bindView(alias,gift.raw);
 setNativeHauntedHourlyToy(f.area,gift.toy);assert.ok(f.area.fieldc78===gift.toy);
 const before=f.heap.diagnostics().heapAllocations;
 forgetNativeHauntedHourlyToy(alias);f.world.freeNativePetConstruction(gift.raw);
 assert.equal(f.area.fieldc78,null);assert.equal(f.heap.diagnostics().heapAllocations,before-1);
});
test('forgotten or replaced gifts cannot clear a later hourly gift',()=>{
 const f=fixture(),first=f.makeToy(),next=f.makeToy();
 setNativeHauntedHourlyToy(f.area,first.toy);setNativeHauntedHourlyToy(f.area,null);
 setNativeHauntedHourlyToy(f.area,next.toy);forgetNativeHauntedHourlyToy(first.toy);
 assert.ok(f.area.fieldc78===next.toy);
 setNativeHauntedHourlyToy(f.area,first.toy);forgetNativeHauntedHourlyToy(next.toy);
 assert.ok(f.area.fieldc78===first.toy);forgetNativeHauntedHourlyToy(first.toy);assert.equal(f.area.fieldc78,null);
});
test('area retirement forgets the association without owning or deleting its retained gift',()=>{
 const f=fixture(),gift=f.makeToy();setNativeHauntedHourlyToy(f.area,gift.toy);
 setNativeHauntedHourlyToy(f.area,null);f.world.freeNativePetConstruction(f.areaRaw);
 assert.doesNotThrow(()=>forgetNativeHauntedHourlyToy(gift.toy));assert.equal(f.heap.bytes(gift.raw).length,4);
});
test('the actual Mansion deleting head forgets a gift before freeing the Area',()=>{
 const f=fixture(),world={...f.world,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),destroyNativeAreaDownload4afee0:()=>{}};
 const area=createNativeHauntedMansionConstruction(world).construct(world.allocateNativePetConstruction(0xc8c),{container:'Area/Haunted Mansion.env',sha256:NATIVE_HAUNTED_MANSION_MODULE_SHA256});
 const gift=f.makeToy();setNativeHauntedHourlyToy(area,gift.toy);
 createNativeAreaHeadDeletion(world).invoke(area,area.fieldc80,area.fieldc80.field0,8,1);
 assert.throws(()=>f.heap.bytes(area),/freed/);assert.doesNotThrow(()=>forgetNativeHauntedHourlyToy(gift.toy));assert.equal(f.heap.bytes(gift.raw).length,4);
});
test('retiring an hourly gift does not grant another minute-zero draw',()=>{
 const f=fixture(),gift=f.makeToy(),world={...f.world,getShlGlobals:()=>({field278:1}),getLocalTime:bytes=>bytes.fill(0),nextRandom:()=>{assert.fail('original nonzero hourly slot prevents an extra draw');}};
 setNativeHauntedHourlyToy(f.area,gift.toy);forgetNativeHauntedHourlyToy(gift.toy);f.world.freeNativePetConstruction(gift.raw);
 const life=createNativeHauntedMansionLifecycle(world);life.hourly(f.area);life.hourly(f.area);
 assert.equal(f.area.fieldc78,null);
});
test('consumed slots wait for observed minute one, while null downloads remain retryable',()=>{
 const f=fixture(),gift=f.makeToy();let minute=0,draws=0;
 const world={...f.world,getShlGlobals:()=>({field278:1}),getLocalTime:bytes=>new DataView(bytes.buffer,bytes.byteOffset,16).setUint16(10,minute,true),nextRandom:()=>{draws++;return 0;},getNativeHauntedMansionLifecycleStackBytes:(_a,n)=>new Uint8Array(n),initializeNativeHostToy:()=>null};
 const life=createNativeHauntedMansionLifecycle(world);
 setNativeHauntedHourlyToy(f.area,gift.toy);forgetNativeHauntedHourlyToy(gift.toy);assert.ok(nativeHauntedHourlySlotConsumed(f.area));
 minute=2;life.hourly(f.area);minute=0;life.hourly(f.area);assert.equal(draws,0);assert.ok(nativeHauntedHourlySlotConsumed(f.area));
 minute=1;life.hourly(f.area);assert.ok(!nativeHauntedHourlySlotConsumed(f.area));assert.equal(draws,0);
 minute=0;life.hourly(f.area);life.hourly(f.area);assert.equal(draws,2,'failed downloads retain the original retry behavior');
});
