import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanEatDrinkFromBowl} from '../../web/petz/native-plan-eat-drink-from-bowl.js';
import {createNativePlanInsanity} from '../../web/petz/native-plan-insanity.js';
import {createNativePlanTossSpriteWithPet} from '../../web/petz/native-plan-toss-sprite-with-pet.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
// Plans24/41/98 with hooked owner/manager virtuals, plus the new Pet bodies
// +680 (4f41c0), +714 (4f5680) and Sprite+258 (420b00) on real references.
function fixture(kind,{plan:fields={},returns={},random=0}={}){
 const events=[],empty={execution:{field0:{address:0x5bbe20}}},target={execution:{field0:{address:0x5b92d8}}},peer={execution:{field0:{address:0x5b92d8},flag3e0c:0,field3d50:{field0:{address:0x5bf1ec}},field4b70:70,field4b74:74}};
 const actor={execution:{}},s=actor.execution;s.field0={address:0x5b88c0};s.field3b7c=constructNativeSpriteReference({});s.field3d50={field0:{address:0x5bf1ec}};s.field3e04=10;s.field4aec={execution:{field0:{address:0x5b9d00}}};s.field4b64={field5bb78:'history'};
 const plan={field4:kind.id,field14:target,field24:peer,field28:1,field2c:0,field30:0,field34:1,field38:0,field40:0,...fields};
 const label=x=>x===target?'T':x===peer?'P':x===empty?'E':x===actor?'A':x===plan?'plan':x===s.field4aec?'H':typeof x==='object'&&x!==null?'out':x;
 const draws=Array.isArray(random)?[...random]:null;
 const world={global66acf8:empty,global66a338:'cursor',nextRandom:()=>draws?draws.shift():random,getShell:()=>({field2ac:{left:100,top:0,right:500,bottom:480}}),
  recordNativePetInteractionHistory4ee5a0:(...args)=>events.push(['history',...args]),
  [`invokeNative${kind.name}PlanVirtual`]:(a,t,slot,...args)=>{events.push([a===actor?'own':label(a),slot,...args.map(label)]);const r=returns[slot];if(r!==undefined)return typeof r==='function'?r(...args):r;if(slot===0xf8||slot===0x8f8||slot===0x258){args[0].field0=slot;args[0].field4=slot+1;return args[0];}return 0;},
  [`invokeNative${kind.name}PlanManagerVirtual`]:(m,t,slot,...args)=>{events.push(['m',slot,...args.map(label)]);if(slot===0xc)return returns.goal??{field14:target,field44:kind.id,field78:0};}};
 return{actor,s,plan,target,peer,empty,events,world,run:()=>kind.create(world).execute(actor,plan)};
}
const kinds={bowl:{id:24,name:'EatDrinkFromBowl',create:createNativePlanEatDrinkFromBowl},insanity:{id:41,name:'Insanity',create:createNativePlanInsanity},toss:{id:98,name:'TossSpriteWithPet',create:createNativePlanTossSpriteWithPet}};
const slots=f=>f.events.map(e=>e[1]);

test('eatDrinkFromBowl phase0 pauses only for a held bowl, then approaches with the 10% fast flag and +6c copy',()=>{
 for(const [held,roll,fast] of[[1,9*4,1],[0,10*4,0]]){const f=fixture(kinds.bowl,{plan:{field34:0},returns:{0x36c:held},random:roll});f.run();
  assert.deepEqual(f.events,[['own',0x36c,'T'],...(held?[['own',0x3a0,-1,666]]:[]),['own',0x740],['own',0x6b8,'T']]);assert.deepEqual([f.s.field3da4,f.s.field3d68,f.s.flag3d70,f.s.flag3d74,f.plan.flag6c],[1,64,fast,0,0]);}
});
test('eatDrinkFromBowl phase4 clamps the heading into +3c80, reads Sprite+258 and defers the bowl order to phase8 (bug fix; original set +3b8c here)',()=>{
 for(const [heading,kind,facing]of[[100,0,50],[-100,0,-50],[20,0,20],[100,6,-999]]){
  const f=fixture(kinds.bowl,{plan:{field38:4},returns:{0xe8:7,0x374:heading,0x18c:kind}});f.s.field3c80=-999;let assigned=null;
  const head={};head.field4=head;head.field8=head;f.world.resolveReferenceLinkHead=()=>head;f.s.field3b7c=constructNativeSpriteReference({});f.target.field130={field4:0};createNativeReferenceLink(f.world).assign(f.s.field3b7c,f.target);f.s.field3b8c=1;
  f.run();assigned=f.s.field3b7c.fieldc;
  assert.equal(assigned,null);assert.equal(f.s.field3b8c,-1);assert.equal(f.s.flag3b78,1);assert.equal(f.s.field3c80,facing);assert.deepEqual([f.s.field3c6c,f.s.field3cb0],[0x49,7]);
  const read=f.events.find(e=>e[1]===0x258);assert.deepEqual(read,['T',0x258,'out',kind===6?heading:facing]);assert.deepEqual([f.s.field3c84,f.s.field3c88],[0x258,0x259]);
  assert.deepEqual(f.events.at(-1),['own',0x654,'T',-1]);
 }
});
test('eatDrinkFromBowl phase0 clears only its own bowl order before re-approaching (bug fix; original 558dfc kept it); phase7 re-approaches through +68 (5590a2)',()=>{
 for(const own of[true,false]){
  const f=fixture(kinds.bowl,{plan:{field38:0}}),head={};head.field4=head;head.field8=head;f.world.resolveReferenceLinkHead=()=>head;
  const order=own?f.target:f.peer;order.field130={field4:0};f.s.field3b7c=constructNativeSpriteReference({});createNativeReferenceLink(f.world).assign(f.s.field3b7c,order);f.s.field3b8c=1;
  f.run();
  assert.deepEqual(f.events,[['own',0x36c,'T'],['own',0x740],['own',0x6b8,'T']]);
  assert.equal(f.s.field3b8c,own?-1:1);assert.equal(f.s.field3b7c.fieldc,own?null:f.peer);assert.equal(f.s.flag3b78,own?1:undefined);
 }
 const g=fixture(kinds.bowl,{plan:{field38:7}});g.s.field3b8c=1;g.run();
 assert.deepEqual(g.events,[['m',0x68,'plan',0]]);assert.equal(g.plan.flag6c,1);assert.equal(g.s.field3b8c,1);
});
test('eatDrinkFromBowl phase1 marks the walking pet for re-sorting on every update (bug fix; original 4c1ce0 kept an overlapping pair in its order); the other walks do not',()=>{
 for(const phase of[1,5,9,13]){const f=fixture(kinds.bowl,{plan:{field38:phase}});f.s.field3b8c=-1;
  for(let update=0;update<2;update++){f.s.flag3b78=0;f.events.length=0;f.run();assert.equal(f.s.flag3b78,phase===1?1:0,`phase ${phase}`);assert.deepEqual(slots(f),[0x358,0x33c]);}
  assert.equal(f.s.field3b8c,-1);assert.equal(f.s.field3b7c.fieldc,null);}
});
test('eatDrinkFromBowl phase8 orders the docked pet against the bowl, enters +680 then records DEFB history from +72c(actor,2) at interval60; phase12 maps +72c<=95 to 414',()=>{
 for(const [kind,side]of[[0,1],[6,3]]){
  const f=fixture(kinds.bowl,{plan:{field38:8},returns:{0x72c:33,0x18c:kind}}),head={};head.field4=head;head.field8=head;f.world.resolveReferenceLinkHead=()=>head;f.target.field130={field4:0};f.s.field3b7c=constructNativeSpriteReference({});
  f.run();assert.deepEqual(f.events,[['T',0x18c,7],['own',0x680,'T'],['own',0x72c,'A',2],['history','history',0x42464544,33,60]]);
  assert.equal(f.s.field3b7c.fieldc,f.target);assert.equal(f.s.field3b8c,side);
 }
 for(const [level,action]of[[95,414],[96,512]]){const g=fixture(kinds.bowl,{plan:{field38:12},returns:{0x72c:level}});g.run();assert.equal(g.plan.field4c,72);assert.deepEqual(g.events.at(-1),['own',0x6e0,action,1,'T','cursor',1]);}
 const h=fixture(kinds.bowl,{plan:{field38:10},returns:{0x410:25},random:24*4});h.run();assert.deepEqual(h.events,[['own',0x410,0,25,90],['m',0x68,'plan',72]]);
});
test('eatDrinkFromBowl phase41 needs an exact +540 byte of1; phase37 stands up only without a holder; tail1 skips phases12..15',()=>{
 const f=fixture(kinds.bowl,{plan:{field38:41},returns:{0x540:0x101}});f.run();assert.deepEqual(f.events,[['own',0x540,'T'],['own',0x33c,'T'],['own',0x84,0,5],['m',0x68,'plan',0]]);
 const g=fixture(kinds.bowl,{plan:{field38:41},returns:{0x540:2}});g.run();assert.deepEqual(g.events,[['own',0x540,'T'],['m',0x68,'plan',36]]);
 const fail=fixture(kinds.bowl,{plan:{field38:9},returns:{0x358:1,0x260:0}});fail.run();assert.deepEqual(fail.events,[['own',0x358,'T'],['T',0x260],['m',0x58]]);
 const keep=fixture(kinds.bowl,{plan:{field38:13},returns:{0x358:1,0x260:0}});keep.run();assert.deepEqual(slots(keep),[0x358,0x260,0x33c]);
 const held=fixture(kinds.bowl,{plan:{field38:5},returns:{0x358:0,0x33c:{}}});held.run();assert.deepEqual(held.events.at(-1),['m',0x68,'plan',36]);
});
test('insanity entry routes role1 to phase32, else a 50% draw to phase16; wander uses rand2 y then x around the view centre',()=>{
 const role=fixture(kinds.insanity,{plan:{field34:0,field30:1}});role.run();assert.deepEqual(role.events,[['m',0x68,'plan',32]]);assert.equal(role.plan.flag6c,0);
 const go=fixture(kinds.insanity,{plan:{field34:0},random:49*4});go.run();assert.deepEqual(go.events,[['m',0x68,'plan',16]]);assert.equal(go.plan.flag6c,1);
 const f=fixture(kinds.insanity,{plan:{field38:16},random:[19*4,5,7]});f.plan.flag6c=1;f.run();
 assert.equal(f.plan.flag6c,0);assert.deepEqual(f.events,[['own',0x6b4,(300-100+(7>>2)%201)|0,(240-100+(5>>2)%201)|0]]);
});
test('insanity tail2 loops to phase4 while unsettled after16, releases from28, otherwise finishes with5',()=>{
 const loop=fixture(kinds.insanity,{plan:{field38:18,flag6c:0}});loop.run();assert.deepEqual(loop.events,[['m',0x68,'plan',4]]);
 const late=fixture(kinds.insanity,{plan:{field38:30}});late.plan.flag6c=1;late.run();assert.deepEqual(late.events,[['m',0xc],['own',0x8a8,'T','E',1,0],['m',0x54]]);
 const early=fixture(kinds.insanity,{plan:{field38:14,flag6c:0}});early.run();assert.equal(early.plan.field34,5);assert.deepEqual(early.events,[['m',0x50,'plan']]);
 const act=fixture(kinds.insanity,{plan:{field38:20}});act.run();assert.deepEqual(act.events[0],['own',0x6e0,0x1f7,0,'T','P',1]);
});
test('tossSpriteWithPet phase8 feeds +8f8 the pre-pushed eight arguments and posts event0x1d to the partner',()=>{
 const f=fixture(kinds.toss,{plan:{field38:8},returns:{0xe8:a=>a===4?40:20,0x374:12,0x8bc:333}});f.run();
 assert.deepEqual(f.events.map(e=>e.slice(0,2)),[['own',0xe8],['own',0xe8],['own',0xf8],['own',0x374],['own',0x8bc],['own',0xe8],['own',0x8f8],['P',0x790],['m',0x68]]);
 assert.deepEqual(f.events[6],['own',0x8f8,'out',20,333,-1,12,0xf8,0xf9,40]);assert.deepEqual(f.events[7],['P',0x790,0x1d,'T','A']);assert.deepEqual([f.s.field4b70,f.s.field4b74],[0x8f8,0x8f9]);
});
test('tossSpriteWithPet waiting role starts at40, which aims back at the partner and predicts the catch point',()=>{
 const wait=fixture(kinds.toss,{plan:{field34:0,field28:0}});wait.run();assert.deepEqual(wait.events,[['m',0x68,'plan',40]]);
 const f=fixture(kinds.toss,{plan:{field38:40},returns:{0x374:100,0xe8:a=>a===4?40:20,0x8bc:333}});f.run();
 assert.equal(f.plan.field54,-28);assert.deepEqual(f.events.find(e=>e[1]===0x8f8),['own',0x8f8,'out',40,333,-1,-28,70,74,20]);assert.deepEqual(f.events.at(-1),['m',0x68,'plan',44]);
 const tail=fixture(kinds.toss,{plan:{field38:17},returns:{goal:{field44:98,field78:51}}});tail.run();assert.deepEqual(slots(tail),[0xc,0x358,0x330,0xc,0x358,0x330]);
});
test('Pet+680, Pet+714 and Sprite+258 are recovered bodies on real reference links',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),make=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};Object.assign(a,{kind:'pet',id:heads.size+1,guidHex:String(heads.size+1).padStart(32,'0')});const head={};head.field4=head;head.field8=head;heads.set(a,head);return a;};
 const states=[],calls=[];
 const run=(create,slot,args,returns={},extra={})=>{const actor=make(),s=actor.execution;constructNativeSpriteReference(s.field4b10);constructNativeSpriteReference(s.field4b20);s.field31fc=0;s.field3200=0;
  const world={...heap.hostServices,resolveReferenceLinkHead:a=>heads.get(a),petStateMachineNewState:(a,id)=>states.push(id),invokeNativeFollowPlanOwnerVirtual:(a,t,sl,...rest)=>{calls.push([sl,...rest]);return returns[sl]??0;},...extra};
  create(world).ownerVirtual(actor,s.field0,slot,...args(actor));return s;};
 const bowl=make();let s=run(createNativePlanEatDrinkFromBowl,0x680,()=>[bowl]);assert.equal(s.field4b10.fieldc,bowl);assert.deepEqual(calls.splice(0),[[0x84,0,5]]);assert.deepEqual(states.splice(0),[37]);
 const sprite=make(),partner=make();s=run(createNativePlanTossSpriteWithPet,0x714,()=>[sprite,partner],{0x36c:1});assert.equal(s.field4b20.fieldc,partner);assert.equal(s.field4b10.fieldc,sprite);assert.deepEqual(calls.splice(0),[[0x84,0,5],[0x36c,sprite]]);assert.deepEqual(states.splice(0),[79]);
 const holder=make(),asked=[];s=run(createNativePlanTossSpriteWithPet,0x714,()=>[0,partner],{},{global66a338:{},invokeNativeGoalCandidateOwnerVirtual:(a,t,sl,...rest)=>{asked.push([sl,...rest]);return sl===0x26c?1:sl===0x100?holder:0;}});
 assert.equal(s.field4b20.fieldc,partner);assert.equal(s.field4b10.fieldc,holder);assert.deepEqual(calls.splice(0),[[0x84,0,5]]);assert.deepEqual(asked,[[0x26c,partner],[0x100]]);assert.deepEqual(states.splice(0),[80]);
 const out={field0:9,field4:9};assert.equal(createNativePlanEatDrinkFromBowl({}).ownerVirtual(bowl,{address:0x5b92d8},0x258,out,77),out);assert.deepEqual([out.field0,out.field4],[0,0]);
});
