import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetStatePickupSprite} from '../../web/petz/native-pet-state-pickup-sprite.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 s.field0={address:0x5b7e28};const target={execution:{field0:{address:0x111},field3694:123}};s.field4b1c=target;s.field4900=65535;s.field3cc0=7;s.field3cbc=8;s.field4b30=21;s.field3d50={field0:{address:0x222}};
 const controls={status:0,handled:0,near:1,pet:0,species:0,dependent:0,age:0,character:0,goal:0},calls=[],world={
  getNativePickupStateStackBytes:(_actor,size)=>new Uint8Array(size).fill(0xa5),
  invokeNativePickupSpriteStateVirtual(a,t,slot,...args){calls.push([slot,a,...args]);if(slot===0x4a0){assert.equal(heap.readPointer(args[0],0),actor);args[0].field0=controls.status;return controls.handled;}if(slot===0x138)return controls.dependent;if(slot===0x38c)return controls.near;if(slot===0x26c)return controls.pet;if(slot===0x18c)return args[0]===8?controls.age:controls.species;if(slot===0xc)return controls.character;},
  callNativePetManagerVirtual:(m,slot,phase)=>{calls.push(['goal',m,slot,phase]);return{field44:controls.goal};},
 };
 return{heap,actor,s,target,controls,calls,world,api:createNativePetStatePickupSprite(world)};
}
test('entry selects action77 only for matching saved target outside goal35, and exit skips the frame',()=>{
 for(const [id,goal,expected]of[[123,0,77],[123,35,21],[999,0,21],[65535,0,21]]){
  const f=fixture(),registry=f.heap.hostServices.allocateNativePetConstruction(4);f.heap.writePointer(registry,0,f.target);f.world.global66a85c=registry;f.world.global66a860=1;f.s.field4900=id;f.controls.goal=goal;
  f.api.execute(f.actor,257,1);assert.equal(f.calls[0][0],0x3ac);assert.deepEqual(f.calls.at(-1).slice(2),[expected]);assert.equal(f.calls.at(-1)[0],0x8b8);assert.equal(f.calls.some(x=>x[0]===0x4a0),false);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});
test('only the live event bit attaches; pending bit and handled frames do not',()=>{
 for(const [live,pending,handled,attach]of[[4,0,0,true],[0,4,0,false],[4,0,1,false]]){
  const f=fixture();f.s.field3068=live;f.s.field306c=pending;f.controls.handled=handled;f.api.execute(f.actor,0,0);
  assert.equal(f.calls.some(x=>x[0]===0x394),attach);if(attach){assert.deepEqual(f.calls.find(x=>x[0]===0x394).slice(2),[f.target,7,8,-1,0,1,0]);assert.equal(f.calls.at(-1)[0],0x274);}
 }
});
test('dependent use at threshold completes phase4 without pickup, but below threshold attaches',()=>{
 for(const age of [29,30]){const f=fixture();f.s.field3068=4;f.controls.dependent=1;f.controls.age=age;f.api.execute(f.actor,0,0);assert.equal(f.calls.some(x=>x[0]===0x394),age===29);if(age===30){assert.deepEqual(f.calls.map(x=>x[0]),[0x4a0,0x138,0x18c,0x274,'goal']);assert.equal(f.calls.at(-1)[3],4);}assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}
});
test('pet attachment chooses species action and relationship callback reloads target',()=>{
 for(const [species,action]of[[0,36],[1,54]]){const f=fixture(),next={execution:{field0:{address:0x333}}};f.s.field3068=4;f.controls.pet=1;f.controls.species=species;
  const original=f.world.invokeNativePickupSpriteStateVirtual;f.world.invokeNativePickupSpriteStateVirtual=(a,t,slot,...args)=>{const result=original(a,t,slot,...args);if(slot===0x394)f.s.field4b1c=next;return result;};
  f.api.execute(f.actor,0,0);assert.equal(f.calls.find(x=>x[0]===0x394)[5],action);assert.equal(f.calls.at(-1)[0],0x738);assert.equal(f.calls.at(-1)[2],next);
 }
});
test('ingestion publishes flag before its call; character predicate clears ingestion and attaches',()=>{
 for(const character of [0,1]){const f=fixture();f.s.field3068=4;f.s.flag4b88=1;f.controls.character=character;
  const original=f.world.invokeNativePickupSpriteStateVirtual;f.world.invokeNativePickupSpriteStateVirtual=(a,t,slot,...args)=>{if(slot===0x4d4)assert.equal(f.s.flag4910,1);return original(a,t,slot,...args);};
  f.api.execute(f.actor,0,0);assert.equal(f.s.flag4b88,character?0:1);assert.equal(f.calls.some(x=>x[0]===0x4d4),!character);assert.equal(f.calls.some(x=>x[0]===0x394),!!character);
 }
});
test('completion observes held target, carry target and ingestion flag independently',()=>{
 for(const mode of ['none','held','carry','ingest']){const f=fixture();f.controls.status=1;if(mode==='held')f.s.field330c=f.target;if(mode==='carry')f.s.field3ef4=f.target;if(mode==='ingest')f.s.flag4b88=1;f.api.execute(f.actor,0,0);assert.equal(f.calls.at(-1)[3],mode==='none'?4:3);}
});
test('native exception retires automatic storage after the published entry prefix',()=>{
 const f=fixture();f.world.invokeNativePickupSpriteStateVirtual=()=>{throw{nativeCode:9};};assert.throws(()=>f.api.execute(f.actor,1,0),e=>e.nativeCode===9);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

// Keep State24 and its target dispatcher real; only frame/attachment geometry is supplied.
import {createNativeEnchantedBoxConstruction} from '../../web/petz/native-enchanted-box-construction.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as boxInventory} from '../../web/petz/native-enchanted-box-resource-inventory.js';
function realBoxPickup(name,unknown=false){
 const f=fixture();delete f.world.invokeNativePickupSpriteStateVirtual;
 Object.assign(f.world,f.heap.hostServices,{getNativeEnchantedBoxConstructionStackBytes:(_a,n)=>new Uint8Array(n)});
 const module=boxInventory.find(x=>x.container===`Toyz/${name}.toy`);
 const box=createNativeEnchantedBoxConstruction(f.world).construct(f.world.allocateNativePetConstruction(name==='Haunted Box'?0x3cec:0x3cfc),module);
 f.s.field4b1c=box;f.s.field4b64={flag5bbb2:0};f.s.field3080={field150:0};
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
for(const name of ['Enchanted Box','Haunted Box'])test(`State24 real dispatch reaches ${name} native SetUsed no-op`,()=>{
 const f=realBoxPickup(name),before=f.heap.bytes(f.box).slice();
 f.api.execute(f.actor,0,0);
 assert.deepEqual(f.calls.filter(x=>x[0]==='attachment').map(x=>x[1]),[0x38c,0x394]);
 assert.deepEqual(f.heap.bytes(f.box),before);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('State24 unknown target still fails closed with slot and module identity',()=>{
 const f=realBoxPickup('Enchanted Box',true);
 assert.throws(()=>f.api.execute(f.actor,0,0),e=>/invokeUnknownNativePickupSpriteStateVirtual/.test(e.message)&&/274/.test(e.message)&&/Unknown Box/.test(e.message)&&/1234/.test(e.message));
});
