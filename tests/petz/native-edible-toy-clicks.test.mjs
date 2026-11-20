import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeEdibleToyClicks,roundNativeEdible} from '../../web/petz/native-edible-toy-clicks.js';

// EdibleSprite RunClicksDropped 4ec7a0 tail and the +310 placement 4ed740, on a constructed Bone.
function fixture(kind='bone',speed=0,randoms=[]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>1,nextRandom:()=>randoms.shift()??0,getNativeNullSprite:()=>null,global66a338:{},notifyNativeToyPickup:()=>{}};
 const actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),kind),calls=[];
 new DataView(heap.bytes(actor).buffer,heap.bytes(actor).byteOffset).setFloat64(0x3bd0,speed,true);
 const virtual=(a,table,slot,...args)=>{calls.push([slot,...args]);if(slot===0x27c)return speed;if(slot===0x18c)return 0;if(slot===0x330)return 5;if(slot===0x32c)return 6;if(slot===0x328)return 7;};
 return{heap,world,actor,s:actor.execution,calls,api:createNativeEdibleToyClicks(world,virtual)};
}
test('slow release clears the holder link and 3ca0, sets adjective 10 to 40 and rotates through +330, +32c, +328 with the flag set',()=>{
 const f=fixture();f.s.field3ca0=9;f.api.release(f.actor,0,0);
 assert.equal(f.s.field3358.fieldc,null);assert.equal(f.s.field3ca0,0);
 const after=f.calls.slice(f.calls.findIndex(c=>c[0]===0x27c));
 assert.deepEqual(after,[[0x27c],[0x190,10,40],[0x330,1],[0x32c,1],[0x328,1],[0x110,7,6,5,0]]);
 for(const o of [0x1f58,0x1de8,0x1ea0])assert.equal(f.actor.fudgers[`0x${o.toString(16)}`].field68,0);
});
for(const [first,second,drift] of [[4,60,31],[0,60,-31]])test(`fast release spins with drift ${drift}`,()=>{
 const f=fixture('bone',31,[first,second]);f.api.release(f.actor,0,0);
 assert.deepEqual(f.calls.filter(c=>c[0]===0x190),[[0x190,10,3]]);assert.ok(!f.calls.some(c=>c[0]===0x110));
 assert.equal(f.actor.fudgers['0x298'].field74,drift);
});
test('45b320 rounds half away from zero',()=>{assert.deepEqual([2.5,-2.5,2.49,-0.5,0].map(roundNativeEdible),[3,-3,2,-1,0]);});
test('+310 placement aims, shrinks 31c8 and moves ball A onto the near point',()=>{
 const f=fixture();const s=f.s;s.field3080={};s.field31cc=10;
 // Cartesian pose: ball 2 (3c68) at (4,6), ball 4 (3c6c) at (4,26); bounds at (0,0); 32bc.. bounds rect.
 f.world.getFrameGeometryPose=()=>{s.field32bc=100;s.field32c0=50;s.field32c4=140;s.field32c8=90;return{points:{2:[4,6,0],4:[4,26,0]},bounds:{left:0,top:0}};};
 const api=createNativeEdibleToyClicks(f.world,(a,t,slot,...args)=>{if(slot===0x4c||slot===0x208)return;throw Error('slot '+slot.toString(16));});
 api.place(f.actor,{x:200,y:100},{x:200,y:110},{positive:0,negative:1,ballA:-1,ballB:-1,toNear:1,toFar:0,aimX:-129,aimY:-129,aimZ:-129,reach:-1});
 // atan2(dx=0, dy=10)=0; length 20, wanted min(10,1000)=10: 31c8 = (10+0)*10/20-10 = -5, then (10-5)*10/20-10 = -8.
 assert.equal(s.field3200,0);assert.equal(s.field31c8,-8);
 // Ball A at (104,56) moves to (200,100): rect shifted by (96,44).
 assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[196,94,236,134]);
});
