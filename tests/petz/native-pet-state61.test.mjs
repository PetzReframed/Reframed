import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetState61} from '../../web/petz/native-pet-state61.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';

// State61 57c950 (cursor tug) with Pet+628 57d240 and +8d0 57d660.
function fixture({pop=0,mask=0,answers={},reach=0,slack=0,lift=0,action=0xcd,latched=0}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];
 const node=()=>{const head={};head.field4=head;head.field8=head;return head;};
 const model=heap.hostServices.allocateNativePetConstruction(0x3700);
 const toy={field130:{field4:0},head:node(),execution:{field0:{address:0x5bb000},field3080:{fieldc:{field184:model}},field3c6c:4,field31c8:lift}};
 const cursor={execution:{field0:{address:0x5bc000},field3694:0x1234}};
 const controller=heap.hostServices.allocateNativePetConstruction(0x20);
 const actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');constructNativeSpriteReference(actor.execution.field4a90);
 Object.assign(actor.execution,{field0:{address:0x5b88c0},field3d50:{field0:{address:0x5bf1ec}},field4b1c:toy,flag4b6c:latched,flag4b88:0,field4b30:action,field4b68:0,field330c:null,field3e04:40,field3e08:30});
 const label=x=>x===toy?'toy':x===cursor?'cur':x===actor?'A':typeof x==='object'&&x!==null?'obj':x;
 const world={...heap.hostServices,global66a338:cursor,deviceIoControl:()=>1,resolveReferenceLinkHead:t=>t.head,getShell:()=>({field2cc:controller}),
  getGazeBallOffset:(a,res,base,rect,ball)=>{events.push(['ball',label(a),base,ball]);return {x:0,y:slack};},
  callNativePetManagerVirtual:(m,slot,...args)=>events.push(['end',...args]),nextRandom:()=>0,
  invokeNativeState61Virtual:(a,t,slot,...args)=>{events.push([label(a),slot,...args.map(label)]);
   if(slot===0x4a0){args[0].field0=mask;return pop;}
   if(slot===0xf8)return Object.assign(args[0],{field0:0,field4:0});
   if(slot===0x34)return {x:0,y:reach};
   if(slot===0x28)return {left:0,top:0,right:10,bottom:10};
   return answers[slot];}};
 return{heap,model,events,actor,s:actor.execution,toy,cursor,api:createNativePetState61(world)};
}
const shown=(f,ball)=>f.heap.bytes(f.model,0x35cc+ball,1)[0];
test('state61 entry links and marks the toy, attaches it for ball13, hides ball13 and requests 0x209 then 0xcd',()=>{
 const f=fixture({pop:1,answers:{0xe8:3,0x330:1}});f.api.execute(f.actor,1,0);
 assert.equal(f.s.field4a90.fieldc,f.toy);assert.deepEqual([f.toy.execution.field3ca0,f.toy.execution.field3ca4],[f.actor,3]);
 assert.deepEqual(f.events.slice(0,8),[['A',0xe8,3],['A',0xfc,'toy',-1,0,3,13],['A',0x6c0,'cur'],['A',0x3c8],['A',0xb4,0],['A',0x8c8,0x209,1,0],['A',0x8b8,0xcd],['toy',0x28]]);
 assert.equal(shown(f,13),1);assert.equal(f.s.field4b30,0xcd);
 const g=fixture();g.api.execute(g.actor,0,1);assert.deepEqual(g.events,[['A',0x628]]);
});
test('state61 releases the toy (0xd5) when the Case does not hold it and a 0xcd roll passes',()=>{
 const f=fixture({pop:1,answers:{0xe8:3,0x330:0,0x94:1}});f.s.field4a90.fieldc=f.toy;f.api.execute(f.actor,0,0);
 const tail=f.events.filter(e=>e[0]==='A'&&[0x820,0x394,0x84,0xbc,0x8b8].includes(e[1]));
 assert.deepEqual(tail,[['A',0x820,0x26],['A',0x394,'toy',3,1,-1,'toy',1,0],['A',0x84,2,5],['A',0xbc],['A',0x8b8,0xd5]]);
 assert.deepEqual([f.s.flag4b6c,f.s.flag4b88,f.toy.execution.field3ca4],[1,1,1]);
});
test('state61 yanks (0xd1 then +628) once the cursor pulls more than 50 beyond the toy slack',()=>{
 const f=fixture({pop:1,reach:100,slack:20,action:0xd3,answers:{0xe8:3,0x330:1,0x94:1}});f.s.field4a90.fieldc=f.toy;f.api.execute(f.actor,0,0);
 assert.deepEqual(f.events.filter(e=>e[0]==='A'&&[0x8b8,0x628].includes(e[1])),[['A',0x8b8,0xd1],['A',0x628]]);
 const g=fixture({pop:1,reach:100,slack:20,action:0xcd,answers:{0xe8:3,0x330:1,0x94:1}});g.s.field4a90.fieldc=g.toy;g.api.execute(g.actor,0,0);
 assert.deepEqual(g.events.slice(-3),[['A',0xb4,0],['A',0x8c8,0x209,1,0],['end',3]]);
});
test('state61 completed scripts rotate the tug actions and queue primary0x61 toward the cursor',()=>{
 const pull=fixture({mask:1,latched:0,reach:0,slack:5,action:0xcd,answers:{0xe8:3,0x330:1,0x94:1}});pull.s.field4a90.fieldc=pull.toy;
 pull.s.flag4b6c=0;pull.api.execute(pull.actor,0,0);
 // diff -5 with zero lift toggles 0xcd -> 0xce.
 assert.equal(pull.s.field4b30,0xce);
 const lead=fixture({mask:1,reach:40,slack:5,action:0xcb,answers:{0xe8:3,0x330:1,0x94:1}});lead.s.field4a90.fieldc=lead.toy;lead.api.execute(lead.actor,0,0);
 assert.equal(lead.s.field4b30,0xd3);
 assert.deepEqual(lead.events.filter(e=>e[1]===0x90).map(e=>e.length),[3,3]);
 const done=fixture({mask:1,latched:1,answers:{0xe8:3}});done.s.field4a90.fieldc=done.toy;done.api.execute(done.actor,0,0);assert.deepEqual(done.events.at(-1),['end',3]);
});
test('Pet+628 unpauses, releases the toy by mouth, shows ball13 and resets three aims',()=>{
 const f=fixture({answers:{0xe8:3}});f.s.field4a90.fieldc=f.toy;f.s.field330c=f.toy;f.heap.bytes(f.model,0x35cc+13,1)[0]=1;
 const calls=[];f.api.endTug(f.actor);
 assert.deepEqual([f.toy.execution.field3ca0,f.toy.execution.field3ca4],[null,1]);assert.equal(shown(f,13),0);
 assert.deepEqual(f.events.filter(e=>e[1]===0x3a0),[['A',0x3a0,-1,666]]);
});
