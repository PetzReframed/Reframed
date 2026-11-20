import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetStateLeanOnLedge} from '../../web/petz/native-pet-state-lean-on-ledge.js';
import {createNativePetStateDispatch} from '../../web/petz/native-pet-state-dispatch.js';

// State29 StateLeanOnLedge 4fdaa0: entry, the cue2 mouth grab, the first
// completed script's ball3 box test against the target rectangle, and the
// later completions (hit: end 3 or 4 by +330c; miss: 20% end 4, else 0x63e/0x63d).
function fixture({pop=0,mask=0,cue=0,near=0,ball={x:100,y:200},rect=[95,150,120,260],rolls=[]}={}){
 const events=[],target={execution:{field0:{address:0x123456}}},manager={field0:{address:0x5bf1ec}};
 const actor={execution:{field0:{address:0x5b88c0},field3d50:manager,field4b1c:target,flag4b6c:0,flag4b88:0,field3068:cue,field330c:null}};
 const samples=rolls.map(r=>r*4);
 const api=createNativePetStateLeanOnLedge({nextRandom:()=>samples.shift(),callNativePetManagerVirtual:(m,slot,...args)=>events.push(['m',slot,...args]),invokeNativeLeanOnLedgeVirtual:(a,t,slot,...args)=>{
  const who=a===target?'T':'A';events.push([who,slot,...args.map(x=>x===target?'target':x===actor?'actor':typeof x==='object'&&x!==null?'obj':x)]);
  if(slot===0x4a0){args[0].field0=mask;return pop;}
  if(slot===0xe8)return 33;
  if(slot===0x38c)return near;
  if(slot===0xf8){args[0].field0=ball.x;args[0].field4=ball.y;return args[0];}
  if(slot===0x328){[args[0].field0,args[0].field4,args[0].field8,args[0].fieldc]=rect;return args[0];}
 }});
 return{events,actor,s:actor.execution,target,api};
}
test('entry clears +4b6c, looks forward and plays 0x355; exit returns before PopPetScript',()=>{
 const f=fixture({pop:1});f.s.flag4b6c=1;f.api.execute(f.actor,1,0);
 assert.deepEqual(f.events,[['A',0x3ac],['A',0x8c4,0x355],['A',0x4a0,'obj']]);assert.equal(f.s.flag4b6c,0);
 const g=fixture();g.api.execute(g.actor,1,1);assert.deepEqual(g.events,[['A',0x3ac],['A',0x8c4,0x355]]);
});
test('cue2 grabs the target with ball3 only when +38c finds it within 70',()=>{
 const f=fixture({cue:4,near:1});f.api.execute(f.actor,0,0);
 assert.deepEqual(f.events,[['A',0x4a0,'obj'],['A',0xe8,3],['A',0x38c,'target',33,0x46],['A',0xe8,3],['A',0x394,'target',33,0,-1,0,1,0],['T',0x274,'actor']]);
 const g=fixture({cue:4,near:0});g.api.execute(g.actor,0,0);assert.deepEqual(g.events.slice(1),[['A',0xe8,3],['A',0x38c,'target',33,0x46]]);
 const h=fixture({cue:3,near:1});h.api.execute(h.actor,0,0);assert.deepEqual(h.events,[['A',0x4a0,'obj']]);
});
test('the first completed script tests ball3 x±10, y-30..y+70 against the target rectangle',()=>{
 const f=fixture({mask:1});f.api.execute(f.actor,0,0);
 assert.deepEqual(f.events,[['A',0x4a0,'obj'],['A',0xe8,3],['A',0xf8,'obj',33],['A',0x328,'obj','target'],['A',0x3ac],['A',0x8c4,0x63f],['A',0x4a0,'obj']]);
 assert.deepEqual([f.s.flag4b6c,f.s.flag4b88],[1,1]);
 // Strict edges: the box's left edge 90 must be below the rectangle's right edge.
 for(const rect of[[60,150,90,260],[111,150,140,260],[95,10,120,170],[95,270,120,300]]){
  const g=fixture({mask:1,rect});g.s.flag4b88=1;g.api.execute(g.actor,0,0);
  assert.deepEqual(g.events.slice(-3),[['A',0x328,'obj','target'],['A',0x8c4,0x63e],['A',0x4a0,'obj']]);assert.equal(g.s.flag4b88,0);
 }
});
test('later completions: a hit ends with 3 holding the target or 4; a miss ends with 4 on a 20% roll',()=>{
 const f=fixture({mask:1});f.s.flag4b6c=1;f.s.flag4b88=1;f.s.field330c=f.target;f.api.execute(f.actor,0,0);assert.deepEqual(f.events.slice(-1),[['m',0x5c,3]]);
 const g=fixture({mask:1});g.s.flag4b6c=1;g.s.flag4b88=1;g.api.execute(g.actor,0,0);assert.deepEqual(g.events.slice(-1),[['m',0x5c,4]]);
 const h=fixture({mask:1,rolls:[80]});h.s.flag4b6c=1;h.api.execute(h.actor,0,0);assert.deepEqual(h.events,[['A',0x4a0,'obj'],['m',0x5c,4]]);
 const i=fixture({mask:1,rolls:[79,79]});i.s.flag4b6c=1;i.api.execute(i.actor,0,0);assert.deepEqual(i.events.slice(1),[['A',0x8c4,0x63e],['A',0x4a0,'obj']]);
 const j=fixture({mask:1,rolls:[0,80]});j.s.flag4b6c=1;j.api.execute(j.actor,0,0);assert.deepEqual(j.events.slice(1),[['A',0x8c4,0x63d],['A',0x4a0,'obj']]);
});
test('state dispatch routes descriptor 5bdfec to State29',()=>{
 const events=[],descriptor={field0:{address:0x5bdfec}},actor={execution:{field0:{address:0x5b88c0},flag4b6c:1,field3068:0}};
 const dispatch=createNativePetStateDispatch({getNativeActionRegistry:()=>({field0:Object.assign([],{29:descriptor})}),invokeNativeLeanOnLedgeVirtual:(a,t,slot,...args)=>{events.push(slot);if(slot===0x4a0)return 1;}});
 dispatch.dispatch(actor,{field4:29},1,0);assert.deepEqual(events,[0x3ac,0x8c4,0x4a0]);assert.equal(actor.execution.flag4b6c,0);
});

// Actual State29 dispatch and canonical allocated Boxes; no hook for target+274.
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeEnchantedBoxConstruction} from '../../web/petz/native-enchanted-box-construction.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as boxInventory} from '../../web/petz/native-enchanted-box-resource-inventory.js';
function realBoxLedge(name){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,calls=[];
 const world={...heap.hostServices,getNativeEnchantedBoxConstructionStackBytes:(_a,n)=>new Uint8Array(n)};
 const module=boxInventory.find(x=>x.container===`Toyz/${name}.toy`),box=createNativeEnchantedBoxConstruction(world).construct(world.allocateNativePetConstruction(name==='Haunted Box'?0x3cec:0x3cfc),module);
 s.field0={address:0x5b7e28};s.field4b1c=box;s.field4b64={flag5bbb2:0};s.field3080={field150:0};actor.stackReset.activeStack=world.allocateNativePetConstruction(0x120);
 // One remaining frame: cue2 fires without entering the separate completed-script branch.
 heap.bytes(actor.stackReset.activeStack)[0x90]=1;
 Object.assign(world,{getNativeActionRegistry:()=>({field0:Object.assign([],{29:{field0:{address:0x5bdfec}}})}),getPetFrameUpdateTick:()=>1,getFrameUpdateDrawRect:()=>({left:0,top:0,right:10,bottom:10}),saveStackPlaybackReference(){},stepStackCommands(){s.field3068=4;return{kind:'frame',continuation:0x484a86};},updateFrameUpdateFrame(){},getFrameUpdateAlignment:()=>0,moveStackPlaybackRect(){},getFrameUpdateHoldPoint:()=>({x:0,y:0}),constrainFrameUpdateRect(){},contactFrameUpdate(){},publishFrameUpdateRect(){},queueFrameUpdateAlignment(){},invokeNativePickupAttachmentVirtual(a,t,slot,...args){assert.equal(a,actor);assert.ok([0xe8,0x38c,0x394].includes(slot));calls.push([slot,...args]);return slot===0xe8?3:slot===0x38c?1:undefined;}});
 return{heap,world,actor,box,calls,api:createNativePetStateLeanOnLedge(world),dispatch:createNativePetStateDispatch(world)};
}
for(const name of ['Enchanted Box','Haunted Box'])test(`State29 real cue2 dispatch reaches ${name} SetUsed without replacing the target route`,()=>{
 const f=realBoxLedge(name),bytes=f.heap.bytes(f.box).slice();f.dispatch.dispatch(f.actor,{field4:29},0,0);
 assert.deepEqual(f.calls.map(x=>x[0]),[0xe8,0x38c,0xe8,0x394]);assert.deepEqual(f.calls.at(-1).slice(1),[f.box,3,0,-1,0,1,0]);assert.deepEqual(f.heap.bytes(f.box),bytes);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('State29 Box allowance is captured canonical root and slot274 only; hooks retain precedence',()=>{
 const f=realBoxLedge('Enchanted Box'),root=f.box.execution.field0,host=f.box.execution.field3430.field0;
 for(const table of [{...root},host,{address:0x123456}])assert.throws(()=>f.api.invoke(f.box,table,0x274,f.actor),/invokeUnknownNativeLeanOnLedgeVirtual/);
 assert.throws(()=>f.api.invoke(f.box,root,0x240),/invokeUnknownNativeLeanOnLedgeVirtual/);
 f.box.execution.field0={...root};assert.equal(f.api.invoke(f.box,root,0x274,f.actor),undefined);
 let observed;f.world.invokeNativeLeanOnLedgeVirtual=(...args)=>{observed=args;return 71;};assert.equal(f.api.invoke(f.box,root,0x274,f.actor),71);assert.deepEqual(observed,[f.box,root,0x274,f.actor]);
});
