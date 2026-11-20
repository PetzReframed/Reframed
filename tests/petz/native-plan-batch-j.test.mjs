import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePlanBatchJ} from '../../web/petz/native-plan-batch-j.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

// Plans 23/32/35/36/38/39/44/68/71/93 through the batch owner/manager hooks.
function fixture(id,phase,{status=1,returns={},draws=[],shell={field2ac:0,field2b0:0,field2b4:640,field2b8:480},actorFields={},plan:planFields={}}={}){
 const events=[],empty={tag:'empty'},manager={tag:'manager'},target={execution:{field0:{address:0x5b92d8},field3b6c:0}},peer={tag:'peer'};
 const actor={execution:{field0:{address:0x5b88c0},field3d50:manager,field4904:11,field4908:22,field4aec:{tag:'helper'},field4adc:{tag:'utility'},field31f8:0,field3e04:40,...actorFields}};
 const plan={field4:id,field14:target,field24:peer,field28:7,field34:status,field38:phase,field3c:0,field40:0,field58:3,...planFields};
 const name=x=>x===actor?'A':x===target?'T':x===empty?'E':x===plan?'P':x===peer?'R':x?.tag==='helper'?'H':x?.tag==='utility'?'U':x;
 const world={global66acf8:empty,nextRandom:()=>{if(!draws.length)throw Error('unexpected rand');return draws.shift();},getShell:()=>shell,
  invokeNativePlanBatchJVirtual:(a,t,slot,...args)=>{events.push([name(a),slot,...args.map(name)]);const r=returns[slot];if(slot===0x318){args[0].field0=r?.[0]??100;args[0].field4=r?.[1]??100;return args[0];}return typeof r==='function'?r(...args):r;},
  invokeNativePlanBatchJManagerVirtual:(receiver,t,slot,...args)=>{events.push(['m',slot,...args.map(name)]);if(slot===0xc)return{field14:target};}};
 return{events,actor,plan,target,world,run:()=>createNativePlanBatchJ(world,id).execute(actor,plan)};
}
const release=[['m',0xc],['A',0x8a8,'T','E',1,0],['m',0x54]];
const rand=percent=>percent*4; // (rand>>2)%100 === percent for percent<100

test('plan44 jumpToCeiling: status0 then +69c on the target; phase4 releases and completes',()=>{
 const f=fixture(44,0,{status:0});f.run();assert.equal(f.plan.field34,1);assert.deepEqual(f.events,[['A',0x69c,'T']]);
 const g=fixture(44,4);g.run();assert.deepEqual(g.events,release);
 const tail=fixture(44,6);tail.run();assert.deepEqual(tail.events,[['m',0x50,'P']]);assert.equal(tail.plan.field34,5);
 const fail=fixture(44,7);fail.run();assert.deepEqual(fail.events,[['m',0x58]]);
});
test('plan35 groomCapturedSprite: actions 0x5c/0x195, +748 pickup 0x5a and release',()=>{
 const a=fixture(35,0);a.run();assert.deepEqual(a.events,[['A',0x6e0,0x5c,0,'T','R',1]]);
 const b=fixture(35,4);b.run();assert.deepEqual(b.events,[['A',0x6c0,'R'],['A',0x6e0,0x195,0,'T','R',1]]);
 const c=fixture(35,8);c.run();assert.deepEqual(c.events,[['A',0x748],['A',0x6d0,'R',0x5a,0,0]]);
 const d=fixture(35,12);d.run();assert.deepEqual(d.events,release);
});
test('plan36 guardSprites: walk to +4904/+4908, action 0x1a4 at the helper, 50% jump to 12',()=>{
 const a=fixture(36,0);a.run();assert.equal(a.actor.execution.flag3d71,0);assert.deepEqual(a.events,[['A',0x740],['A',0x6b4,11,22]]);
 const b=fixture(36,8);b.run();assert.equal(b.plan.field4c,0);assert.deepEqual(b.events,[['A',0x6e0,0x1a4,0,'T','H',1]]);
 const jump=fixture(36,6,{draws:[rand(49)]});jump.run();assert.deepEqual(jump.events,[['m',0x68,'P',12]]);
 const stay=fixture(36,6,{draws:[rand(50)]});stay.run();assert.deepEqual(stay.events,[['m',0x50,'P']]);
});
test('plan39 hoardSprites: status0 jumps to4; phase5 fails unless the pet holds the target; phase8 +678',()=>{
 const s=fixture(39,9,{status:0});s.run();assert.deepEqual(s.events,[['m',0x68,'P',4]]);
 const held=fixture(39,5);held.run();assert.deepEqual(held.events,[['A',0x33c,'T'],['m',0x58]]);
 const own=fixture(39,5);own.world.invokeNativePlanBatchJVirtual=(a,t,slot)=>{own.events.push(slot);return own.actor;};own.run();assert.deepEqual(own.events,[0x33c]);
 const p8=fixture(39,8);p8.run();assert.equal(p8.plan.field4c,4);assert.deepEqual(p8.events,[['A',0x678,0x4e,0]]);
});
test('plan23 eatCapturedSprite: a held mouth ball skips to4; phase4 records TREA history then +67c',async()=>{
 const skip=fixture(23,0,{status:0,actorFields:{field3310:5},returns:{0xe8:5}});skip.run();assert.deepEqual(skip.events,[['A',0xe8,3],['m',0x68,'P',4]]);
 const eat=fixture(23,0,{status:0,actorFields:{field3310:5},returns:{0xe8:6}});eat.run();assert.deepEqual(eat.events,[['A',0xe8,3],['A',0x748],['A',0x6d0,'T',0x5a,0,1]]);
 const hist=[],p4=fixture(23,4,{actorFields:{field4b64:{field5bb78:{tag:'history'}}},returns:{0x72c:37}});p4.world.recordNativePetInteractionHistory4ee5a0=(...args)=>hist.push(args);p4.run();
 assert.deepEqual(p4.events,[['A',0x72c,'A',2],['A',0x67c]]);assert.deepEqual(hist,[[{tag:'history'},0x54524541,37,60]]);
});
test('plan71 reactToSound: status0 draws rand2(5,12), turns away 70% when |heading|>95; +58 counts down',()=>{
 const turn=fixture(71,0,{status:0,draws:[12,rand(69)],returns:{0x374:-96}});turn.run();assert.equal(turn.plan.field50,8);assert.deepEqual(turn.events,[['A',0x3c0],['A',0x374,'A'],['m',0x68,'P',8]]);assert.equal(turn.plan.field58,3);
 const near=fixture(71,0,{status:0,draws:[0],returns:{0x374:95}});near.run();assert.equal(near.plan.field58,2);assert.deepEqual(near.events.slice(2),[['A',0x6c4],['A',0x6e0,7,1,'T','R',1]]);
 const p8=fixture(71,8,{draws:[rand(10),256],returns:{0x374:-5}});p8.run();assert.deepEqual(p8.events,[['A',0x3b0],['A',0x374,'A'],['A',0x65c,0]]);
 const act=fixture(71,8,{draws:[rand(50)]});act.run();assert.deepEqual(act.events,[['A',0x3b0],['A',0x6e0,0x23,1,'T','R',1]]);
 const back=fixture(71,10);back.run();assert.deepEqual(back.events,[['m',0x68,'P',0]]);
});
test('plan68 potatoBug: the 2.2*+3e04 projection must stay inside the view and pass a 20% gate',()=>{
 const inside=fixture(68,4,{draws:[rand(20)],returns:{0x374:0,0x318:[100,100]}});inside.run();assert.deepEqual(inside.events.map(e=>e[1]),[0x318,0x374,0x750]);assert.deepEqual(inside.events.at(-1),['A',0x750,0x1e7,0x32]);
 const roll=fixture(68,4,{draws:[rand(19)],returns:{0x374:0}});roll.run();assert.deepEqual(roll.events.at(-1),['m',0x68,'P',8]);
 const out=fixture(68,4,{returns:{0x374:0,0x318:[100,450]}});out.run();assert.deepEqual(out.events.at(-1),['m',0x68,'P',8]); // +88 down leaves the view, no roll
 const p8=fixture(68,8);p8.run();assert.deepEqual(p8.events,[['A',0x750,0x1e8,0]]);
});
test('plan32 goToOpenArea: rand2 y then x within 100 of the view centre',()=>{
 const f=fixture(32,0,{draws:[28,600]});f.run();assert.equal(f.actor.execution.flag3d72,1);
 assert.deepEqual(f.events,[['A',0x740],['A',0x6b4,(320-100)+150,(240-100)+7]]);
});
test('plan93 stealToy: status0 jumps to8; approach with fudger 100 and ball23; phase20 sets carry fields',()=>{
 const s=fixture(93,0,{status:0});s.run();assert.deepEqual(s.events,[['m',0x68,'P',8]]);
 const p20=fixture(93,20,{returns:{0xe8:31}});p20.run();const e=p20.actor.execution;
 assert.deepEqual([p20.plan.field4c,e.field3cb0,e.field3c70,e.field3c80,e.field3c7c],[8,31,0x19,0x80,-1]);assert.deepEqual(p20.events,[['A',0x744],['A',0xe8,0x17],['A',0x658,'T','R']]);
 const p9=fixture(93,9,{actorFields:{flag3d88:1}});p9.run();assert.deepEqual(p9.events,[['m',0x68,'P',12]]);
 const tail=fixture(93,13,{returns:{0x358:1}});tail.run();assert.deepEqual(tail.events,[['A',0x358,'T'],['m',0x58]]);
 const p24=fixture(93,24);p24.run();assert.equal(p24.plan.field4c,0x1c);assert.deepEqual(p24.events,[['A',0x704,'R']]);
});
test('plan38 hideBehindSprite: status0 rand2(15,30); phase8 releases once +3c reaches +60; marked targets fail',()=>{
 const s=fixture(38,2,{status:0,draws:[12]});s.run();assert.equal(s.plan.field60,18);
 const done=fixture(38,8,{plan:{field3c:18,field60:18}});done.run();assert.deepEqual(done.events,release);
 const loop=fixture(38,8,{plan:{field3c:17,field60:18}});loop.run();assert.deepEqual(loop.events,[['m',0x68,'P',4]]);
 const marked=fixture(38,9);marked.target.execution.field3b6c=-30000;marked.run();assert.deepEqual(marked.events,[['A',0x358,'T'],['m',0x58]]);
 const found=fixture(38,9,{returns:{0x358:1}});found.run();assert.deepEqual(found.events,[['A',0x358,'T'],...release]);
 const p1=fixture(38,1,{plan:{field40:2},actorFields:{field3d80:0x21}});p1.run();assert.deepEqual([p1.actor.execution.field3d80,p1.plan.field28],[0x16,0]);
});
test('Pet+69c/+67c/+658/+704 retarget, stand and enter their states in source order',()=>{
 for(const [slot,expected] of [[0x69c,['link',[0x84,0,5]]],[0x67c,[[0x84,0,5]]],[0x704,[[0x84,0,5],'link']],[0x658,['link','link',[0x84,0,5]]]]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),order=[],stop={nativeCode:1};
  actor.execution.field0={address:0x5b88c0};constructNativeSpriteReference(actor.execution.field4b10);constructNativeSpriteReference(actor.execution.field4b20);const target={field130:{field4:0}},head={};head.field4=head;head.field8=head;
  const world={...heap.hostServices,resolveReferenceLinkHead:()=>{order.push('link');return head;},invokeNativeFollowPlanOwnerVirtual:(a,t,s,...args)=>{order.push([s,...args]);if(s===0x84)return;throw stop;}};
  // The state entry itself needs the full state machine; the evidence test pins each 4d32f0 argument.
  try{createNativePlanBatchJ(world,44).ownerVirtual(actor,actor.execution.field0,slot,target,target);}catch{}
  assert.deepEqual(order.slice(0,expected.length),expected,`slot0x${slot.toString(16)}`);
 }
});
test('Pet+40c maps a trait onto [lo,hi] (inverted when hi<=lo) and +6c4 aims three fudgers',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};
 const calls=[],draws=[0,20,12,200,16]; // +2b8(50) yes, rand2(10,20)=15, rand2(0,15)=3, +2b8(50) no, rand2(5,22)=9
 const world={...heap.hostServices,nextRandom:()=>draws.shift(),invokeNativeFollowPlanOwnerVirtual:(a,t,s,...args)=>{calls.push([s,...args]);if(s===0x10)return 1;if(s===0x72c)return 37;if(s===0x2b8)return calls.filter(c=>c[0]===0x2b8).length===1?1:0;}};
 const api=createNativePlanBatchJ(world,68);
 assert.equal(api.ownerVirtual(actor,actor.execution.field0,0x40c,8,90,100),93);assert.equal(api.ownerVirtual(actor,actor.execution.field0,0x40c,8,100,90),96);
 calls.length=0;api.ownerVirtual(actor,actor.execution.field0,0x6c4);
 assert.deepEqual(calls,[[0xdc,0,0,0,2500,0]]);assert.equal(draws.length,0);
 assert.deepEqual([actor.fudgers['0x408'].field10,actor.fudgers['0x4c0'].field10,actor.fudgers['0x578'].field10],[15,3,-9]);
 assert.deepEqual([actor.execution.field303c,actor.execution.field3240,actor.execution.field3230],[4,2,0]);
});
test('Pet+944 57fe10 rounds the distance from an unsigned32-bit sum of squares',async()=>{
 const {nativePetDistance944}=await import('../../web/petz/native-pet-hoard-target.js');
 assert.equal(nativePetDistance944(0,0,3,4),5);assert.equal(nativePetDistance944(0,0,1,1),1);assert.equal(nativePetDistance944(0,0,2,1),2);
 assert.equal(nativePetDistance944(5,5,5,5),0);assert.equal(nativePetDistance944(0,0,40000,40000),56569);
});
test('Pet+940 57fed0 checks shelf then roll, searches the empty Case host and scene, and frees its storage',async()=>{
 const {createNativePetHoardTarget}=await import('../../web/petz/native-pet-hoard-target.js');
 for(const [shelf,roll] of [[0,1],[1,0],[1,1]]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};
  const order=[],caseActor={execution:{field3430:{field114:0}},field130:{field4:0}},head={};head.field4=head;head.field8=head;
  const world={...heap.hostServices,global66a820:{field114:0},global66ab54:caseActor,resolveReferenceLinkHead:()=>head,
   invokeNativePetHoardTargetVirtual:(a,t,slot,...args)=>{order.push(slot);if(slot===0x350)return shelf;if(slot===0x2b8){assert.equal(args[0],50);return roll;}}};
  const baseline=heap.diagnostics();
  assert.equal(createNativePetHoardTarget(world).invoke(actor,actor.execution.field0,0x940),null);
  assert.deepEqual(order,shelf?[0x350,0x2b8]:[0x350]);assert.deepEqual(heap.diagnostics(),baseline);assert.equal(heap.stackDiagnostics().frames,0);
 }
});
