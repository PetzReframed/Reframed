import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetStatePickup} from '../../web/petz/native-pet-state-pickup.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 s.field0={address:0x5b7e28};const target={execution:{field0:{address:0x111}}};s.field4b1c=target;s.field3cb0=7;s.field3d50={field0:{address:0x222}};
 const controls={status:0,handled:0,near:1,pet:0,species:0,close:0},calls=[],world={
  getNativePickupStateStackBytes:(_actor,size)=>new Uint8Array(size).fill(0xa5),
  invokeNativePickupStateVirtual(a,t,slot,...args){calls.push([slot,a,...args]);if(slot===0x318){assert.equal(args[1],target);args[0].field0=123;args[0].field4=456;return args[0];}if(slot===0x8b4)return 12;if(slot===0x4a0){assert.equal(heap.readPointer(args[0],0),actor);args[0].field0=controls.status;return controls.handled;}if(slot===0x38c)return controls.near;if(slot===0x26c)return controls.pet;if(slot===0x18c)return controls.species;if(slot===0x390)return controls.close;},
  pushNativePickupStateTransition:(a,action)=>calls.push(['transition',a,action]),
  callNativePetManagerVirtual:(m,slot,phase)=>calls.push(['complete',m,slot,phase]),
 };
 return{heap,actor,s,target,controls,calls,world,api:createNativePetStatePickup(world)};
}
test('entry preserves point/action order and exit skips all frame work',()=>{
 const f=fixture();f.s.flag3c74=1;f.api.execute(f.actor,257,1);
 assert.deepEqual(f.calls.map(x=>x[0]),[0x318,0x8c8,0x8b4,'transition']);
 assert.deepEqual([f.s.field3cc4,f.s.field3cc8],[123,456]);assert.deepEqual(f.calls[1].slice(2),[521,1,0]);assert.equal(f.calls[3][2],12);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('handled frame returns before attachment or completion',()=>{const f=fixture();f.controls.handled=1;f.controls.status=1;f.s.flag3c74=1;f.api.execute(f.actor,0,0);assert.deepEqual(f.calls.map(x=>x[0]),[0x4a0]);});
test('either live or pending bit2 triggers toy attachment before use',()=>{
 for(const offset of ['field3068','field306c']){const f=fixture();f.s.flag3c74=1;f.s[offset]=4;f.api.execute(f.actor,0,0);
 assert.deepEqual(f.calls.map(x=>x[0]),[0x4a0,0x38c,0x26c,0x394,0x274]);assert.deepEqual(f.calls[3].slice(2),[f.target,7,0,-1,0,1,0]);assert.equal(f.calls[4][1],f.target);assert.equal(f.calls[4][2],f.actor);}
});
test('pet attachment selects species action and reloads target for the later relationship callback',()=>{
 for(const [species,action]of[[0,36],[1,54],[-1,54]]){const f=fixture(),replacement={execution:{field0:{address:0x333}}};f.controls.pet=1;f.controls.species=species;f.controls.status=1;f.s.flag3c74=1;
 const original=f.world.invokeNativePickupStateVirtual;f.world.invokeNativePickupStateVirtual=(a,t,slot,...args)=>{const result=original(a,t,slot,...args);if(slot===0x394)f.s.field4b1c=replacement;return result;};
 f.api.execute(f.actor,0,0);assert.equal(f.calls.find(x=>x[0]===0x394)[5],action);assert.equal(f.calls.find(x=>x[0]===0x738)[2],replacement);assert.equal(f.calls.at(-1)[3],4);}
});
test('completion distinguishes held identity, non-attaching proximity and failure',()=>{
 for(const [patch,close,phase]of[[{field330c:{}},0,3],[{},1,3],[{},0,4],[{flag3c74:1},1,4]]){const f=fixture();Object.assign(f.s,patch);f.controls.status=1;f.controls.near=0;f.controls.close=close;f.api.execute(f.actor,0,0);assert.equal(f.calls.at(-1)[3],phase);}
 const f=fixture();f.s.field3ef4=f.target;f.controls.status=1;f.api.execute(f.actor,0,0);assert.equal(f.calls.at(-1)[3],3);assert.equal(f.calls.some(x=>x[0]===0x390),false);
});
test('native exceptions retire automatic storage and preserve completed entry fields',()=>{
 const f=fixture();f.world.pushNativePickupStateTransition=()=>{throw{nativeCode:9};};assert.throws(()=>f.api.execute(f.actor,1,0),e=>e.nativeCode===9);assert.deepEqual([f.s.field3cc4,f.s.field3cc8],[123,456]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

// Keep State18 and its target dispatcher real; only frame/attachment geometry is supplied.
import {createNativeEnchantedBoxConstruction} from '../../web/petz/native-enchanted-box-construction.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as boxInventory} from '../../web/petz/native-enchanted-box-resource-inventory.js';
function realBoxPickup(name,unknown=false){
 const f=fixture();delete f.world.invokeNativePickupStateVirtual;
 Object.assign(f.world,f.heap.hostServices,{getNativeEnchantedBoxConstructionStackBytes:(_a,n)=>new Uint8Array(n)});
 const module=boxInventory.find(x=>x.container===`Toyz/${name}.toy`);
 const box=createNativeEnchantedBoxConstruction(f.world).construct(f.world.allocateNativePetConstruction(name==='Haunted Box'?0x3cec:0x3cfc),module);
 f.s.flag3c74=1;f.s.field4b1c=box;f.s.field4b64={flag5bbb2:0};f.s.field3080={field150:0};
 f.actor.stackReset.activeStack=f.heap.hostServices.allocateNativePetConstruction(0x120);
 Object.assign(f.world,{
  getPetFrameUpdateTick:()=>1,getFrameUpdateDrawRect:()=>({left:0,top:0,right:10,bottom:10}),
  saveStackPlaybackReference(){},stepStackCommands(){f.s.field3068=4;return{kind:'frame',continuation:0x484a86};},
  updateFrameUpdateFrame(){},getFrameUpdateAlignment:()=>0,moveStackPlaybackRect(){},
  getFrameUpdateHoldPoint:()=>({x:0,y:0}),constrainFrameUpdateRect(){},contactFrameUpdate(){},publishFrameUpdateRect(){},queueFrameUpdateAlignment(){},
  invokeNativePickupAttachmentVirtual(a,t,slot){assert.equal(a,f.actor);assert.ok([0x38c,0x394].includes(slot));f.calls.push(['attachment',slot]);return slot===0x38c?1:undefined;},
 });
 if(unknown)box.execution.field0={module:{container:'Toyz/Unknown Box.toy'},rva:0x1234};
 // Unknown target must get through the unrelated type query, not a replacement pickup dispatcher.
 if(unknown)f.world.invokeNativeGoalCandidateOwnerVirtual=()=>0;
 return{...f,box};
}
for(const name of ['Enchanted Box','Haunted Box'])test(`State18 real dispatch reaches ${name} native SetUsed no-op`,()=>{
 const f=realBoxPickup(name),before=f.heap.bytes(f.box).slice();
 f.api.execute(f.actor,0,0);
 assert.deepEqual(f.calls.filter(x=>x[0]==='attachment').map(x=>x[1]),[0x38c,0x394]);
 assert.deepEqual(f.heap.bytes(f.box),before);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('State18 unknown target still fails closed with slot and module identity',()=>{
 const f=realBoxPickup('Enchanted Box',true);
 assert.throws(()=>f.api.execute(f.actor,0,0),e=>/invokeUnknownNativePickupStateVirtual/.test(e.message)&&/274/.test(e.message)&&/Unknown Box/.test(e.message)&&/1234/.test(e.message));
});
