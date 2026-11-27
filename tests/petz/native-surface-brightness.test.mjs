import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeSurfaceBrightness,nativeSurfaceBrightnessIndex,NATIVE_SURFACE_BRIGHTNESS_TRANSFORMS} from '../../web/petz/native-surface-brightness.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
const bits=n=>{const d=new DataView(new ArrayBuffer(4));d.setFloat32(0,n,true);return d.getUint32(0,true);};
function fixture(values=[255,254,129,127,7,1,0,253]){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeSurfaceBrightnessStackBytes:n=>new Uint8Array(n).fill(0xa5)},raw=world.allocateNativePetConstruction(0xac),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(0);v.pointers.add(0x94);const surface=v.record(0,0xac),pixels=heap.registerStaticStorage(Uint8Array.from(values));surface.field0={address:0x5aa34c};surface.field14=3;surface.field18=2;surface.field1c=4;surface.field94=pixels;return{heap,world,surface,pixels,api:createNativeSurfaceBrightness(world)};}
test('all nine source levels apply original per-byte truncations including row padding',()=>{const levels=[0,.12,.25,.37,.5,.62,.75,.87,1],expected=[v=>0,v=>v>>>3,v=>v>>>2,v=>(v>>>3)+(v>>>2),v=>v>>>1,v=>(v>>>3)+(v>>>1),v=>(v>>>2)+(v>>>1),v=>(v>>>3)+(v>>>2)+(v>>>1),v=>v];for(let i=0;i<9;i++){const f=fixture(),before=[...f.pixels];assert.equal(f.api.adjust(f.surface,bits(levels[i])),1);assert.deepEqual([...f.pixels],before.map(expected[i]));assert.equal(f.heap.stackDiagnostics().frames,0);}});
test('strict quantizer tie picks earlier level and signed infinities/outside ranges never lock',()=>{const f=fixture();f.api.adjust(f.surface,bits(.56));assert.equal(f.pixels[0],127);for(const level of[-1,2,Infinity,-Infinity]){const f=fixture();f.world.lockNativeTexturePixels=()=>{throw Error('must not lock');};assert.equal(f.api.adjust(f.surface,bits(level)),0);assert.equal(f.heap.stackDiagnostics().frames,0);}});
test('NaN quantizer follows unordered comparison to final level and still locks/unlocks',()=>{const f=fixture(),events=[];f.world.invokeNativeSurfaceBrightnessVirtual=(_s,_t,slot)=>{events.push(slot);if(slot===4)return null;if(slot===0x10)return 4;};assert.equal(f.api.adjust(f.surface,0x7fc00000),1);assert.deepEqual(events,[4,0x10,8]);});
test('height is captured after lock but before stride; unlock reloads the live surface table',()=>{const f=fixture(new Array(12).fill(255)),first=f.surface.field0,next={address:0x12345},events=[];f.world.invokeNativeSurfaceBrightnessVirtual=(s,t,slot)=>{events.push(slot);if(slot===4){assert.equal(t,first);s.field18=1;return f.pixels;}if(slot===0x10){s.field18=3;s.field0=next;return 4;}assert.equal(slot,8);assert.equal(t,next);};f.api.adjust(f.surface,bits(.5));assert.deepEqual([...f.pixels],[127,127,127,127,255,255,255,255,255,255,255,255]);assert.deepEqual(events,[4,0x10,8]);});
test('zero byte count still unlocks; unknown surfaces require actual virtual backend',()=>{const f=fixture();f.surface.field18=0;let unlocked=0;f.world.unlockNativeTexturePixels=()=>unlocked++;assert.equal(f.api.adjust(f.surface,bits(0)),1);assert.equal(unlocked,1);f.surface.field0={address:0x112233};assert.throws(()=>f.api.adjust(f.surface,bits(.5)),/lockNativeTexturePixels/);});
test('unlock failure preserves completed byte writes and native unwind retires only automatic storage',()=>{for(const native of[true,false]){const f=fixture(),error=native?{nativeCode:7}:Error('missing unlock');f.world.unlockNativeTexturePixels=()=>{throw error;};assert.throws(()=>f.api.adjust(f.surface,bits(.25)),e=>e===error);assert.equal(f.pixels[0],63);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}});

test('byte transform lookup is equivalent for every byte at every source level on repeated live content',()=>{const levels=[0,.12,.25,.37,.5,.62,.75,.87,1],shifts=[[],[3],[2],[3,2],[1],[3,1],[2,1],[3,2,1]];for(let level=0;level<9;level++){const f=fixture(Array.from({length:256},(_,i)=>i));f.surface.field18=1;f.surface.field1c=256;for(let pass=0;pass<2;pass++){for(let i=0;i<256;i++)f.pixels[i]=(i+pass*73)&255;const before=[...f.pixels];f.api.adjust(f.surface,bits(levels[level]));assert.deepEqual([...f.pixels],before.map(value=>level===8?value:shifts[level].reduce((sum,shift)=>sum+Math.floor(value/2**shift),0)));}assert.equal(f.heap.stackDiagnostics().frames,0);}});
test('nativeSurfaceBrightnessIndex picks the level adjust applies (Case search shade)',()=>{
 for(const level of[0,.06,.12,.185,.3,.37,.5,.56,.62,.7,.75,.81,.87,.93,1,1.2,-1,2,Infinity,NaN]){
  const b=Number.isNaN(level)?0x7fc00000:bits(level),f=fixture([255,254,129,127,7,1,0,253]),before=[...f.pixels],index=nativeSurfaceBrightnessIndex(b);f.api.adjust(f.surface,b);
  assert.deepEqual([...f.pixels],index<0?before:before.map(v=>NATIVE_SURFACE_BRIGHTNESS_TRANSFORMS[index][v]),String(level));
 }
 assert.equal(nativeSurfaceBrightnessIndex(bits(1)),8);assert.equal(nativeSurfaceBrightnessIndex(bits(.5)),4);
});

test('Desktop shading preserves the exact key in padded BGR rows and shades the pets',()=>{
 const pixels=[3,254,1,3,253,1,33,44,30,40,50,3,254,1,55,66];
 const f=fixture(pixels);
 f.surface.field8=24;
 f.surface.field14=2;
 f.surface.field1c=8;
 f.api.adjust(f.surface,bits(.5),true);
 assert.deepEqual([...f.pixels],[3,254,1,1,126,0,16,22,15,20,25,3,254,1,27,33]);
 const room=fixture(pixels);
 room.surface.field8=24;
 room.surface.field14=2;
 room.surface.field1c=8;
 room.api.adjust(room.surface,bits(.5));
 assert.deepEqual([...room.pixels],pixels.map(value=>value>>>1));
});
