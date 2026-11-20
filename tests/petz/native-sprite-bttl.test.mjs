import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction,nativeAdoptionBallKind,nativeAdoptionBallHeadOffset} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionBallInitialization} from '../../web/petz/native-adoption-ball-initialization.js';
import {isNativeToyClassOverride} from '../../web/petz/native-toy-class-overrides.js';
import {createNativeSpriteBttl,NATIVE_SPRITE_BTTL_SLOTS} from '../../web/petz/native-sprite-bttl.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
// EXE Sprite_Bttl 4955c0 (InitToyResources 495770, RunClicksGrabbed 4957a0) behind the three
// message bottles: InitToy 10001110, PlayFoleySound 100011b0, SetUsed 10001240.
const property=(actor,index)=>actor.execution[`field${(0x3ac4+index*4).toString(16)}`];
function construct(name,rolls=[]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),queue=[...rolls],world={...heap.hostServices,nextRandom:()=>{if(!queue.length)throw Error('unexpected rand');return queue.shift()*4;}};
 const module=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container===`Toyz/${name} Message Bottle.toy`);
 const actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c7c),'bttl',module);
 const data=()=>{const b=heap.bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length);};
 return{heap,world,actor,s:actor.execution,module,data,queue};
}
test('the message bottles construct Sprite_Bttl with the module tables, flags and no banner yet',()=>{
 for(const name of['Green','Clear','Brown']){const {s,data}=construct(name);
  assert.equal(nativeAdoptionBallKind(s.field0),'bttl');assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva],[0x249c,0x2468,0x2458]);
  assert.equal(nativeAdoptionBallHeadOffset(s.field0),0x3c70);assert.equal(s.field3c70.field0.rva,0x2448);assert.equal(s.field3c68,-1);
  assert.deepEqual([0x3669,0x365d,0x365c,0x366a,0x3667,0x365e,0x3660].map(o=>data().getUint8(o)),[1,1,1,1,1,0,0]);assert.equal(s.field366c,5);
  for(const slot of NATIVE_SPRITE_BTTL_SLOTS)assert.ok(isNativeToyClassOverride(s.field0,slot),slot.toString(16));}
});
test('InitToy 10001110: adjective 2 = 0x42 (InitTempAlpo floats it), 6 per bottle, 8, 9 and 10 drawn, 7 = 24',()=>{
 for(const [name,six] of[['Green',3],['Clear',11],['Brown',9]]){const f=construct(name);f.queue.push(4,5,6);
  createNativeAdoptionBallInitialization(f.world).invoke(f.actor,f.s.field0,0x2e4,1,0);
  assert.deepEqual([2,6,8,9,10,7].map(i=>property(f.actor,i)),[0x42,six,34,35,71,24],name);assert.equal(f.queue.length,0);}
});
test('PlayFoleySound plays r%2 then 2+r%3 for lifting and dropping; SetUsed plays 2+r%3 only',()=>{
 const f=construct('Green'),calls=[];const v=(a,t,slot,...args)=>{calls.push([slot,args[1]]);return args[0];};const api=createNativeSpriteBttl(f.world,v);
 f.queue.push(3,4);api.foley(f.actor,0,-1);assert.deepEqual(calls,[[0x2a4,1],[0x2a4,3]]);
 calls.length=0;f.queue.push(5);api.setUsed(f.actor,{});assert.deepEqual(calls,[[0x2a4,4]]);
 // Through the toy virtual dispatch the class bodies answer +2a8 and +274.
 calls.length=0;f.queue.push(0,0);const routed=[];f.world.invokeNativeToyClassVirtual=(a,t,slot,...args)=>{routed.push(slot);return args[0];};
 createNativeToyUpdateVirtuals(f.world)(f.actor,f.s.field0,0x2a8,1,-1);assert.deepEqual(routed,[0x2a4,0x2a4]);
});
