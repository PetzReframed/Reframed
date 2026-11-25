import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetStateToss} from '../../web/petz/native-pet-state-toss.js';
import {createNativePetState37,NATIVE_STATE37_CAST_TYPES} from '../../web/petz/native-pet-state37.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';

// Toss states 79/80/81 (4fb250/4fb430/4fb5d0) and eat state 37 (4fe020) with
// hooked owner, manager and state-machine services.
const CAT={address:0x5b88c0};
let ids=1;
function pet(extra={}){return{kind:'pet',id:ids++,guidHex:'a'.repeat(32),execution:{field0:CAT,field302c:0,flag4b6c:0,field4b68:0,field3068:0,field31fc:0,field3200:0,field3d50:{field0:{address:0x5bf1ec}},...extra}};}
function fixture({mask=0,pop=0,draws=[396],slots={}}={}){
 const events=[],actor=pet(),partner=pet(),target={execution:{field0:{address:0x123456}}};
 actor.execution.field4b1c=target;actor.execution.field4b2c=partner;
 partner.execution.field3d00={field0:{address:0x5b87d4},field4:0};
 partner.stackReset={activeStack:'main',stackSlots:['main'],stacks:{main:{field90:10,field98:6,field84:-1,savedPositions:[]}}};
 const label=x=>x===actor?'A':x===partner?'P':x===target?'T':x;
 const world={nextRandom:()=>draws.length>1?draws.shift():draws[0],
  invokeNativeTossStateVirtual:(a,t,slot,...args)=>{events.push([label(a),slot,...args.map(label)]);if(slot===0x4a0){if(args[0])args[0].field0=mask;return pop;}if(slot in slots)return slots[slot];if(slot===0xe8)return 'ball';return 0;},
  invokeNativeEndFloorPlayManagerVirtual:(m,t,slot,phase)=>{events.push(['end',slot,phase]);},
  petStateMachineNewState:(a,id)=>{events.push(['state',label(a),id]);}};
 return{events,actor,partner,target,s:actor.execution,world,api:createNativePetStateToss(world)};
}
test('State79 entry follows the current toss action or transitions to +8b4(1); its two completions throw then wait',()=>{
 const same=fixture({slots:{0x8b4:0x77}});same.s.field302c=0x77;same.api.execute(same.actor,1,1,79);
 assert.deepEqual(same.events,[['A',0x8b4,0x1a],['A',0x8b8,0x206]]);assert.equal(same.s.flag4b6c,1);
 const first=fixture({mask:1});first.api.execute(first.actor,0,0,79);
 assert.deepEqual(first.events,[['A',0x4a0,{field0:1}],['A',0x3a0,-1,0x29a],['A',0xe8,0x14],['A',0x394,'T','ball',0,-1,0,1,0],['A',0x8b8,0x204],['A',0x8b8,0x206],['A',0x4a0,{field0:1}]]);assert.equal(first.s.flag4b6c,1);
 const second=fixture({mask:1});second.s.flag4b6c=1;second.api.execute(second.actor,0,0,79);
 assert.deepEqual(second.events.slice(1),[['A',0x3a0,-1,0x29a],['state','A',80]]);
});
test('State80 catches only when the latched partner is in State79 with four frames left',()=>{
 for(const [partnerState,latched,remaining,caught]of[[0x4f,1,4,true],[0x4f,1,3,false],[0x4f,0,4,false],[0x50,1,4,false]]){
  const f=fixture();f.s.flag4b6c=1;f.partner.execution.field3d00.field4=partnerState;f.partner.execution.flag4b6c=latched;f.partner.stackReset.stacks.main.field90=6+remaining;
  f.api.execute(f.actor,0,0,80);assert.equal(f.events.some(e=>e[0]==='state'&&e[2]===81),caught,`${partnerState}/${latched}/${remaining}`);
 }
 const enter=fixture();enter.api.execute(enter.actor,1,1,80);assert.deepEqual(enter.events,[['A',0xdc,1,'T',1,2500,0],['A',0x8b8,0x1b]]);
});
test('State80 reads a partner built in the runtime\'s memory through its embedded state machine, as two dogs playing catch have it',()=>{
 // A pet built in the runtime's memory owns its state machine at +3d00 as actor.stateMachine; the execution record's
 // +3d00 is the pointer slot of that machine's first word, its table. Read through that slot, the waiting dog found
 // no table and the game stopped ("Native toss states require invokeUnknownNativeTossStateMachineVirtual.").
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),f=fixture();
 const partner=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');
 partner.execution.field0={address:0x5b92d8};partner.stateMachine.field0={address:0x5b9270};partner.execution.flag4b6c=1;
 partner.stackReset={activeStack:'main',stackSlots:['main'],stacks:{main:{field90:10,field98:6,field84:-1,savedPositions:[]}}};
 f.s.field4b2c=partner;f.s.flag4b6c=1;
 for(const [state,caught] of [[0x4f,true],[0x50,false]]){
  partner.stateMachine.field4=state;f.events.length=0;f.api.execute(f.actor,0,0,80);
  assert.equal(f.events.some(e=>e[0]==='state'&&e[2]===81),caught,`partner state ${state}`);
 }
});
test('State81 takes the sprite on its second update and ends with3 on a 15% roll, else throws again',()=>{
 const enter=fixture();enter.api.execute(enter.actor,1,1,81);assert.deepEqual(enter.events,[['A',0x84,2,5],['A',0xbc],['A',0x8b8,0x207],['A',0x8b8,0x205]]);
 const second=fixture({mask:1,draws:[4*14]});second.s.field4b68=1;second.api.execute(second.actor,0,0,81);
 assert.deepEqual(second.events,[['A',0x3ac],['P',0x3a0,-1,0x29a],['A',0xe8,0x14],['A',0x394,'T','ball',0,-1,0,1,0],['T',0x274,'A'],['A',0x4a0,{field0:1}],['end',0x5c,3]]);
 const again=fixture({mask:1,draws:[4*15]});again.s.field4b68=5;again.api.execute(again.actor,0,0,81);assert.deepEqual(again.events.at(-1),['state','A',79]);
});

function eatFixture({kind=0,drinkable=false,full=false,draws=[0],mask=0,points=[[10,20],[10,20]],mouth=[0,5],bottom=10}={}){
 const events=[],actor=pet({field4b64:{field9b0:{field0:null},field5bb78:'history'}}),food={execution:{field0:{address:0x123456}}};actor.execution.field4b1c=food;
 const pts=[...points];
 const label=x=>x===actor?'A':x===food?'F':x;
 const world={nextRandom:()=>draws.length>1?draws.shift():draws[0],
  castNativeState37Target:(t,type)=>{events.push(['cast',type===NATIVE_STATE37_CAST_TYPES.drinkable?'drink':'bowl']);return drinkable&&type===NATIVE_STATE37_CAST_TYPES.drinkable?food:null;},
  invokeNativeState37Virtual:(a,t,slot,...args)=>{events.push([label(a),slot,...args.map(x=>typeof x==='object'&&x!==null&&!(x in{})?label(x):x)]);
   if(slot===0x18c)return args[0]===7?kind:0;if(slot===0x374)return 10;if(slot===0xe8)return 3;
   if(slot===0x318){const [x,y]=pts.length>1?pts.shift():pts[0];args[0].field0=x;args[0].field4=y;return args[0];}
   if(slot===0xf8){args[0].field0=mouth[0];args[0].field4=mouth[1];return args[0];}
   if(slot===0x328){Object.assign(args[0],{field0:0,field4:0,field8:20,fieldc:bottom});return args[0];}
   if(slot===0x4a0){args[0].field0=mask;return 0;}if(slot===0x250)return full?0:5;if(slot===0x25c)return 3;return 0;},
  invokeNativeEndFloorPlayManagerVirtual:(m,t,slot,phase)=>{events.push(['end',slot,phase]);}};
 return{events,actor,food,s:actor.execution,api:createNativePetState37(world)};
}
test('State37 entry picks eat (0x19c) or drink (0x19d), mouths a nearby non-type6 target and snapshots its point',()=>{
 const eat=eatFixture();eat.api.execute(eat.actor,1,0);
 assert.equal(eat.s.field4b30,0x19c);assert.deepEqual(eat.events.slice(0,7).map(e=>e.slice(0,2)),[['cast','drink'],['F',0x18c],['A',0x8b8],['A',0x374],['F',0x18c],['A',0xe8],['A',0x394]]);
 assert.deepEqual(eat.events[6],['A',0x394,'F',3,0,-1,0,0,1]);assert.deepEqual([eat.s.field4b70,eat.s.field4b74],[10,20]);
 const drink=eatFixture({drinkable:true});drink.api.execute(drink.actor,1,1);assert.equal(drink.s.field4b30,0x19d);
 const typed=eatFixture({kind:14});typed.api.execute(typed.actor,1,1);assert.equal(typed.s.field4b30,0x19d);
 const far=eatFixture({kind:6});far.api.execute(far.actor,1,1);assert.ok(!far.events.some(e=>e[1]===0x394));
});
test('State37 ends with4 when the target drifts 3 or more, or when the mouth reaches its bottom; a completed empty meal ends with3',()=>{
 const drift=eatFixture({points:[[13,20]]});drift.s.field4b70=10;drift.s.field4b74=20;drift.api.execute(drift.actor,0,0);assert.deepEqual(drift.events.at(-1),['end',0x5c,4]);
 const near=eatFixture({points:[[12,21]],mouth:[0,10],bottom:10});near.s.field4b70=10;near.s.field4b74=20;near.api.execute(near.actor,0,0);assert.deepEqual(near.events.at(-1),['end',0x5c,4]);assert.deepEqual([near.s.field4b70,near.s.field4b74],[12,21]);
 for(const [count,draw,ended]of[[3,0,true],[2,0,false],[3,40,false]]){
  const sip=eatFixture({mask:1,draws:[draw]});sip.s.field4b30=0x19d;sip.s.field4b68=count;sip.s.field4b70=10;sip.s.field4b74=20;sip.api.execute(sip.actor,0,0);
  assert.equal(sip.s.field4b68,count+1);assert.equal(sip.events.some(e=>e[0]==='end'&&e[2]===3),ended,`${count}/${draw}`);
  if(!ended)assert.deepEqual(sip.events.filter(e=>e[1]===0x8b8).at(-1),['A',0x8b8,0x19d]);
 }
});
test('Pet+4d8 food effects raise traits1/2/6 by the original amounts, alert a mature pet and stamp +38; type6 food is remembered',async()=>{
 const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js'),{nativePetzInfoTraits}=await import('../../web/petz/native-petz-info-storage.js');
 const run=({kind=0,mature=1,attitude=10,nutrition=4,amount=7,divisor=5,draws=[0]})=>{
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(9*0x2c),traits=nativePetzInfoTraits(raw);for(const t of traits){t.field0={address:0x5a95bc};t.field4=0;}
  const events=[],links=[],food={execution:{field0:{address:0x123456}}},actor=pet({field4b64:{field9b0:{field0:raw},field38:0},field3f28:{}});
  const world={...heap.hostServices,nextRandom:()=>draws.length>1?draws.shift():draws[0],nextUnixTime:()=>12345,
   invokeNativeState37Virtual:(a,t,slot,...args)=>{events.push([a===food?'F':'A',slot,...args.filter(x=>typeof x!=='object')]);
    if(a===food&&slot===0x18c)return {17:nutrition,7:kind,13:amount}[args[0]];if(slot===0x48c)return mature;if(slot===0x72c)return attitude;
    if(slot===0x410)return args[1]===3?2:divisor;if(slot===0x2b8)return 1;return 0;}};
  const api=createNativePetState37(world);if(kind===6)world.resolveReferenceLinkHead=()=>{const h={};h.field4=h;h.field8=h;return h;};
  api.foodEffects(actor,food);return{traits:traits.map(t=>t.field4),events,actor};
 };
 const ordinary=run({});assert.deepEqual(ordinary.traits.slice(0,7),[0,2,1,0,0,0,4]);assert.equal(ordinary.actor.execution.field4b64.field38,12345);assert.ok(ordinary.events.some(e=>e[1]===0x820&&e[2]===1));
 const rounded=run({amount:3,divisor:5});assert.equal(rounded.traits[2],1);
 const content=run({attitude:60});assert.equal(content.traits[6],0);assert.ok(content.events.some(e=>e[1]===0x820));
 const young=run({mature:0});assert.equal(young.traits[6],0);assert.ok(!young.events.some(e=>e[1]===0x820));
});
