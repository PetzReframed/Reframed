import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeEnchantedBoxConstruction} from '../../web/petz/native-enchanted-box-construction.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-enchanted-box-resource-inventory.js';
import {createNativePetState57} from '../../web/petz/native-pet-state57.js';
import {createNativePetStateDispatch} from '../../web/petz/native-pet-state-dispatch.js';
import {nativePetEventRow,createNativePetEventInsertion} from '../../web/petz/native-pet-event-insertion.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
function fixture(name){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeEnchantedBoxConstructionStackBytes:(_a,n)=>new Uint8Array(n)},calls=[];
 const pet=()=>{const p=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');p.execution.field0={address:0x5b88c0};p.field130={field4:0};p.kind='pet';p.id=3000;p.guidHex='01'.repeat(16);return p;},actor=pet(),peer=pet(),s=actor.execution;
 const module=inventory.find(x=>x.container===`Toyz/${name}.toy`),box=createNativeEnchantedBoxConstruction(world).construct(world.allocateNativePetConstruction(name==='Haunted Box'?0x3cec:0x3cfc),module);
 s.field4b1c=peer;s.field4ab0.fieldc=box;peer.execution.field330c=box;s.field4b64={flag5bbb2:0};s.field3080={field150:0};actor.stackReset.activeStack=world.allocateNativePetConstruction(0x120);
 peer.execution.field3b64={field0:NATIVE_AREA_TABLES.root};const vector=peer.execution.field4b48;vector.field0=world.allocateNativePetConstruction(1);vector.field4=0;vector.field8=0;
 const heads=new Map();for(const p of[actor,box]){const raw=world.allocateNativePetConstruction(16),v=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12])v.pointers.add(n);const h=v.record(0,16);h.field0={address:0x5a76ac};h.field4=h;h.field8=h;heads.set(p,h);}
 Object.assign(world,{getNativeActionRegistry:()=>({field0:Object.assign([],{57:{field0:{address:0x5bf7b4}}})}),getPetFrameUpdateTick:()=>1,getFrameUpdateDrawRect:()=>({left:0,top:0,right:10,bottom:10}),saveStackPlaybackReference(){},stepStackCommands(){s.field3068=4;return{kind:'frame',continuation:0x484a86};},updateFrameUpdateFrame(){},getFrameUpdateAlignment:()=>0,moveStackPlaybackRect(){},getFrameUpdateHoldPoint:()=>({x:0,y:0}),constrainFrameUpdateRect(){},contactFrameUpdate(){},publishFrameUpdateRect(){},queueFrameUpdateAlignment(){},
 resolveReferenceLinkHead:p=>{assert.ok(heads.has(p));return heads.get(p);},getModelBall:(p,n)=>{assert.equal(p,actor);assert.equal(n,3);return 3;},
 invokeNativePickupAttachmentVirtual(p,t,slot,...args){assert.equal(p,actor);assert.ok([0x390,0x394].includes(slot));calls.push([slot,...args]);return slot===0x390?1:undefined;},
 invokeNativeScriptSpriteAttachmentVirtual(p,t,slot,...args){assert.equal(p,peer);assert.equal(slot,0x3a0);calls.push([slot,...args]);},
 petStateMachineNewState(p,id){assert.equal(p,actor);calls.push(['state',id]);const row=nativePetEventRow(vector.field0);assert.equal(row.field4,42);assert.equal(row.field8.fieldc,box);assert.equal(row.field18.fieldc,actor);}});
 return{heap,world,actor,peer,box,calls,vector,api:createNativePetState57(world),dispatch:createNativePetStateDispatch(world)};
}
for(const name of['Enchanted Box','Haunted Box'])test(`State57 real dispatch notifies ${name} then posts event42 and requests State58`,()=>{
 const f=fixture(name);f.dispatch.dispatch(f.actor,{field4:57},0,0);
 assert.deepEqual(f.calls,[[0x390,f.box,3,30],[0x3a0,-1,666],[0x394,f.box,3,1,-1,f.peer,1,0],['state',58]]);
 assert.equal(f.vector.field4,1);createNativePetEventInsertion(f.world).destroy(nativePetEventRow(f.vector.field0));assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('State57 Box callback accepts only captured canonical roots and slot274; override retains precedence',()=>{
 const f=fixture('Enchanted Box'),root=f.box.execution.field0,bytes=f.heap.bytes(f.box).slice();
 for(const t of[{...root},f.box.execution.field3430.field0,{address:0x123456}])assert.throws(()=>f.api.invoke(f.box,t,0x274,f.actor),/invokeUnknownNativeState57Virtual/);
 assert.throws(()=>f.api.invoke(f.box,root,0x240),/invokeUnknownNativeState57Virtual/);assert.equal(f.api.invoke(f.box,root,0x274,f.actor),undefined);assert.deepEqual(f.heap.bytes(f.box),bytes);
 f.box.execution.field0={...root};assert.equal(f.api.invoke(f.box,root,0x274,f.actor),undefined);
 let seen;f.world.invokeNativeState57Virtual=(...args)=>{seen=args;return 71;};assert.equal(f.api.invoke(f.box,root,0x274,f.actor),71);assert.deepEqual(seen,[f.box,root,0x274,f.actor]);
});
