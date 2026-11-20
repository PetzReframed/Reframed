import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeEnchantedBoxConstruction} from '../../web/petz/native-enchanted-box-construction.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-enchanted-box-resource-inventory.js';
import {createNativePetState20} from '../../web/petz/native-pet-state20.js';
import {createNativePetStateToss} from '../../web/petz/native-pet-state-toss.js';
import {createNativePetStateDispatch} from '../../web/petz/native-pet-state-dispatch.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
function fixture(name,id){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeEnchantedBoxConstructionStackBytes:(_a,n)=>new Uint8Array(n)},calls=[];
 const pet=()=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};return a;},actor=pet(),peer=pet(),s=actor.execution;
 const module=inventory.find(x=>x.container===`Toyz/${name}.toy`),box=createNativeEnchantedBoxConstruction(world).construct(world.allocateNativePetConstruction(name==='Haunted Box'?0x3cec:0x3cfc),module);
 s.field4b1c=box;s.field4b2c=peer;s.field3cb0=3;s.field4b68=1;s.field3d50={field0:{address:0x5bf1ec}};
 s.field4b64={flag5bbb2:0};s.field3080={field150:0};actor.stackReset.activeStack=world.allocateNativePetConstruction(0x120);heap.bytes(actor.stackReset.activeStack)[0x90]=1;
 constructNativeSpriteReference(s.field3378);
 for(const offset of[0x408,0x4c0,0x578,0x910,0x9c8]){const f=actor.fudgers[`0x${offset.toString(16)}`];f.field0=0;f.field68=5;f.field14=-80;f.field18=80;}
 Object.assign(world,{getNativeActionRegistry:()=>({field0:Object.assign([],{20:{field0:{address:0x5bdf7c}},81:{field0:{address:0x5bdf0c}}})}),
 getPetFrameUpdateTick:()=>1,getFrameUpdateDrawRect:()=>({left:0,top:0,right:10,bottom:10}),saveStackPlaybackReference(){},stepStackCommands(){calls.push(['frame']);s.field3068=4;return{kind:'frame',continuation:0x484a86};},updateFrameUpdateFrame(){},getFrameUpdateAlignment:()=>0,moveStackPlaybackRect(){},getFrameUpdateHoldPoint:()=>({x:0,y:0}),constrainFrameUpdateRect(){},contactFrameUpdate(){},publishFrameUpdateRect(){},queueFrameUpdateAlignment(){},
 getModelBall:(a,n)=>{assert.equal(a,actor);assert.equal(n,20);return 20;},
 invokeNativePickupAttachmentVirtual(a,t,slot,...args){assert.equal(a,actor);assert.ok([0x38c,0x394].includes(slot));calls.push([slot,...args]);return slot===0x38c?1:undefined;},
 invokeNativeScriptSpriteAttachmentVirtual(a,t,slot,...args){assert.equal(a,peer);assert.equal(slot,0x3a0);calls.push([slot,...args]);},
 callNativePetManagerVirtual(m,slot,...args){assert.equal(m,s.field3d50);assert.equal(slot,0x5c);calls.push(['end',...args]);}});
 return{heap,world,actor,peer,box,calls,api:id===20?createNativePetState20(world):createNativePetStateToss(world),dispatch:createNativePetStateDispatch(world)};
}
for(const id of[20,81])for(const name of['Enchanted Box','Haunted Box'])test(`State${id} actual dispatch accepts canonical ${name} SetUsed`,()=>{
 const f=fixture(name,id),bytes=f.heap.bytes(f.box).slice();f.dispatch.dispatch(f.actor,{field4:id},0,0);
 assert.deepEqual(f.calls,id===20?[['frame'],[0x38c,f.box,3,50],[0x394,f.box,3,0,-1,0,1,0],['end',3]]:[[0x3a0,-1,666],[0x394,f.box,20,0,-1,0,1,0],['frame']]);
 assert.deepEqual(f.heap.bytes(f.box),bytes);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
for(const id of[20,81])test(`State${id} canonical-only callback preserves captured table and hook precedence`,()=>{
 const f=fixture('Enchanted Box',id),root=f.box.execution.field0,pattern=id===20?/invokeUnknownNativeState20Virtual/:/invokeUnknownNativeTossStateVirtual/;
 for(const t of[{...root},f.box.execution.field3430.field0,{address:0x123456}])assert.throws(()=>f.api.invoke(f.box,t,0x274,f.actor),pattern);
 assert.throws(()=>f.api.invoke(f.box,root,0x240),pattern);assert.equal(f.api.invoke(f.box,root,0x274,f.actor),undefined);
 f.box.execution.field0={...root};assert.equal(f.api.invoke(f.box,root,0x274,f.actor),undefined);
 let seen;f.world[id===20?'invokeNativeState20Virtual':'invokeNativeTossStateVirtual']=(...args)=>{seen=args;return 71;};assert.equal(f.api.invoke(f.box,root,0x274,f.actor),71);assert.deepEqual(seen,[f.box,root,0x274,f.actor]);
});
