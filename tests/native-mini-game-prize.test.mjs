import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {nativeMiniGameView,NATIVE_MINI_GAME_TABLES} from '../web/native-mini-game-base.js';
import {createNativeMiniGamePrize} from '../web/native-mini-game-prize.js';
import {createNativeMiniGameSmoke} from '../web/native-mini-game-smoke.js';
import {NATIVE_AREA_TABLES} from '../web/native-area-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../web/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../web/native-family-room-toy-resource-inventory.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),frames=[],world={...heap.hostServices,nextRandom:()=>8,getNativeMiniGamePrizeStackBytes:(_a,n)=>{const b=new Uint8Array(n).fill(165);frames.push(b);return b;},getNativeMiniGameSmokeStackBytes:(_a,n)=>new Uint8Array(n)},actor=nativeMiniGameView(world.allocateNativePetConstruction(0x428c)),s=actor.execution; s.field0=NATIVE_MINI_GAME_TABLES.root;
 const names=['Yarn Ball','Rubber Ball','Wood Cat Brush'].map(n=>heap.registerStaticStorage(Uint8Array.from([...Buffer.from(n),0]))),vector=world.allocateNativePetConstruction(12);names.forEach((n,i)=>heap.writePointer(vector,i*4,n));s.field426c=vector;s.field4270=3;
 const area={field0:NATIVE_AREA_TABLES.root},smoke=createNativeMiniGameSmoke(world).construct(world.allocateNativePetConstruction(0x3c74));s.field3c64=area;s.field4278=smoke;
 return{heap,world,actor,s,names,area,smoke,frames,api:createNativeMiniGamePrize(world)};}
test('count is captured before RNG; selected pointer survives sound while Area and Smoke are reloaded',()=>{
 const f=fixture(),events=[],nextVector=f.world.allocateNativePetConstruction(12),replacementArea={field0:{}},replacementSmoke=createNativeMiniGameSmoke(f.world).construct(f.world.allocateNativePetConstruction(0x3c74));f.names.forEach((n,i)=>f.heap.writePointer(nextVector,i*4,n));
 f.world.nextRandom=()=>{f.s.field4270=1;f.s.field426c=nextVector;return 8;};
 f.world.invokeNativeMiniGamePrizeVirtual=(a,t,slot,...args)=>{events.push(slot);const base=f.frames[0].byteOffset;
  if(slot===0x2a4){assert.equal(a,f.actor);assert.equal(t,NATIVE_MINI_GAME_TABLES.root);assert.deepEqual(args.slice(1),[42,0,100,0,0]);assert.equal(f.heap.bytes(args[0]).byteOffset-base,16);f.heap.writePointer(nextVector,8,f.names[0]);f.s.field3c64=replacementArea;}
  if(slot===0x20){assert.equal(a,replacementArea);assert.equal(t,replacementArea.field0);assert.equal(args[0],f.names[2]);assert.equal(args[1],0);assert.deepEqual([args[2].field0,args[2].field4],[500,550]);assert.equal(f.heap.bytes(args[2]).byteOffset-base,0);args[2].field0=-1;args[2].field4=-2;f.s.field4278=replacementSmoke;}
  if(slot===0x38){assert.equal(a,replacementSmoke);assert.equal(t,replacementSmoke.execution.field0);assert.deepEqual(args.slice(1),[500,550]);assert.equal(f.heap.bytes(args[0]).byteOffset-base,8);assert.deepEqual([...new Int32Array(f.frames[0].buffer,0,2)],[500,550]);f.s.field4278=f.smoke;}
 };
 const before=f.heap.diagnostics().heapAllocations;f.api.give(f.actor);assert.deepEqual(events,[0x2a4,0x20,0x38]);assert.equal(f.smoke.execution.flag3c60,1);assert.equal(replacementSmoke.execution.flag3c60,0);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('native failure after sound does not publish smoke or replace borrowed owners',()=>{
 const f=fixture(),error={nativeCode:71},before=f.heap.diagnostics().heapAllocations;f.world.invokeNativeMiniGamePrizeVirtual=(_a,_t,slot)=>{if(slot===0x20)throw error;};
 assert.throws(()=>f.api.give(f.actor),e=>e===error);assert.equal(f.smoke.execution.flag3c60,0);assert.equal(f.s.field3c64,f.area);assert.equal(f.s.field4278,f.smoke);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('default canonical delivery calls real Host loading, toy initialization and parent admission',()=>{
 const f=fixture(),events=[],toy=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c74),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/Wood Cat Brush.toy'));
 // Isolate sound/geometry platform effects; the prize dispatch and Host load/admission are real.
 f.world.global66bf70=f.heap.registerStaticStorage(new Uint8Array(0x130));f.world.getNativeMiniGameSoundStackBytes=n=>new Uint8Array(n);f.world.playNativeMiniGameSound48c040=(_o,_out,id)=>{assert.equal(id,42);events.push('sound');};
 f.world.getNativeHostToyInitializationScratch=(_h,n)=>new Uint8Array(n);f.heap.bindView(f.area,f.heap.registerStaticStorage(new Uint8Array(0x118)));f.area.flag109=0;
 f.world.loadNativeHostToyDownload=(type,path,selector)=>{assert.equal(type,2);assert.equal(selector,0);assert.equal(Buffer.from(path.subarray(0,path.indexOf(0))).toString(),'\\Resource\\Toyz\\Wood Cat Brush.toy');events.push('load');return toy;};
 f.world.invokeNativeHostToyVirtual=(a,_t,slot,...args)=>{assert.equal(a,toy);events.push(slot);if(slot===0x38)assert.deepEqual(args.slice(1),[500,550]);};f.world.invokeNativeHostToyParentVirtual=(a,_t,slot,child)=>{assert.equal(a,f.area);assert.equal(slot,0x14);assert.equal(child,toy);events.push('admit');};
 f.world.dispatchNativeAlpoDrawPoint=()=>{};
 // The inherited draw-point helper calls its actual SetDrawRect and Dirty paths.
 f.world.invokeNativeDrawPointVirtual=()=>{};
 f.api.give(f.actor);assert.deepEqual(events,['sound','load',0x2d8,0x38,'admit']);assert.equal(f.smoke.execution.flag3c60,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('zero-count original division and unknown captured dispatch remain explicit failures',()=>{
 const f=fixture();f.s.field4270=0;assert.throws(()=>f.api.give(f.actor),e=>e.nativeCode===0xc0000094);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.smoke.execution.flag3c60,0);
 const g=fixture();g.s.field0={address:0x12345678};assert.throws(()=>g.api.give(g.actor),/invokeUnknownNativeMiniGamePrizeVirtual/);assert.equal(g.smoke.execution.flag3c60,0);
});
