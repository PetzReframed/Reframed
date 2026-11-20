import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePlanNurse} from '../../web/petz/native-plan-nurse.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

// Plan62 nurse561e20..5626a7 through its owner/manager hooks.
function nurse(phase,{status=1,role=1,peerGoal={field44:62,field78:0,fieldf0:0},attempts=0,draws=[],angle=0,flag=0,b0=0,changeId=false}={}){
 const events=[],empty={tag:'empty'},manager={tag:'manager'},peerManager={tag:'peerManager'},peer={execution:{field0:{address:0x5b92d8},field3d50:peerManager},field130:{field4:0}},target={tag:'target',field130:{field4:0}},helper={execution:{field0:{address:0x5b9d00}}};
 const actor={execution:{field0:{address:0x5b88c0},field3d50:manager,field4aec:helper,field3b7c:{tag:'hold'}}},plan={field4:62,field14:target,field24:peer,field28:role,field34:status,field38:phase,field40:attempts,flag6c:flag,fieldb0:b0};
 const name=x=>x===actor?'A':x===peer?'P':x===empty?'E':x===plan?'L':x===helper?'H':x===target?'T':x;
 const pending=[...draws];
 const world={global66acf8:empty,nextRandom:()=>pending.length?pending.shift():0,resolveReferenceLinkHead:()=>{const h={};h.field4=h;h.field8=h;return h;},
  invokeNativeNursePlanVirtual:(a,t,slot,...args)=>{events.push([name(a),slot,...args.map(name)]);if(slot===0x374)return angle;if(slot===0x318){args[0].field0=100;args[0].field4=200;return args[0];}if(slot===0xe8)return args[0]===16?7:3;if(slot===0x6e0&&changeId)plan.field4=99;},
  invokeNativeNursePlanManagerVirtual:(receiver,t,slot,...args)=>{if(receiver===peerManager&&slot===0xc){events.push(['peer+c']);return peerGoal;}events.push(['m',slot,...args.map(name)]);if(slot===0xc)return{field14:target};}};
 return{events,plan,actor,run:()=>createNativePlanNurse(world).execute(actor,plan)};
}
test('status0 without role1 jumps to phase32 and does not dispatch',()=>{
 const f=nurse(4,{status:0,role:0});f.run();assert.equal(f.plan.field34,1);assert.deepEqual(f.events,[['m',0x68,'L',32]]);
});
test('status0 role1 inserts Goal66 into the peer manager with both pet references and the current priority, then dispatches',async()=>{
 const {createNativeRuntimeMemory:memory}={createNativeRuntimeMemory},heap=memory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map();
 const make=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);return a;};
 const actor=make(),own={tag:'own'},peerManager={tag:'peerManager'},peer={execution:{field0:{address:0x5b92d8},field3d50:peerManager}},inserted=[];actor.execution.field3d50=own;
 const plan={field4:62,field14:null,field24:peer,field28:1,field34:0,field38:22,field40:0};
 const world={...heap.hostServices,global66acf8:null,resolveReferenceLinkHead:a=>heads.get(a),invokeNativeNursePlanVirtual:()=>0,
  invokeNativeNursePlanManagerVirtual:(receiver,t,slot,...args)=>{if(receiver===own&&slot===0xc)return{field38:73};if(receiver===peerManager&&slot===0x10){const g=args[0];inserted.push([g.field4,g.field38,g.field8.fieldc===actor,g.field18.fieldc===actor,g.field28,g.field2c,g.field30]);return;}if(slot===0x68){inserted.push(['jump',args[1]]);return;}}};
 createNativePlanNurse(world).execute(actor,plan);
 assert.deepEqual(inserted,[[0x42,73,true,true,-1,-1,-1],['jump',20]]);assert.equal(plan.field34,1);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(heads.get(actor).field4,heads.get(actor));
});
test('phase0 pauses, resets, retargets +3dd8 and approaches the peer with +4c=48',()=>{
 const f=nurse(0);f.actor.execution.field3dd8=constructNativeSpriteReference({});f.run();assert.equal(f.plan.field4c,48);assert.equal(f.actor.execution.field3d68,32);
 assert.deepEqual(f.events.slice(0,3),[['A',0x3a0,-1,666],['A',0x740],['A',0x6b8,'P']]);assert.equal(f.actor.execution.field3dd8.fieldc,f.plan.field24);
});
test('phase4 marks the helper 55 above the peer, picks ball16 or ball10 by roll, then turns to the helper',()=>{
 for(const [draw,flag,ball] of[[0,1,7],[240,0,3]]){const f=nurse(4,{draws:[draw]});f.run();
  assert.deepEqual(f.events.slice(0,4),[['A',0x318,{field0:100,field4:200},'P'],['H',0x38,{},100,145],['A',0xe8,flag?16:10],['A',0x654,'H',-1]]);
  assert.deepEqual([f.plan.flag6c,f.actor.execution.field3cb0,f.actor.execution.field3da4,f.actor.execution.field3d60,f.actor.execution.field3d64],[flag,ball,1,-64,64]);}
});
test('phase8 turns by rand2 ranges and jumps to phase12 within25 of the current heading',()=>{
 const near=nurse(8,{flag:0,angle:0,draws:[0]});near.run();assert.deepEqual(near.events.at(-1),['m',0x68,'L',12]);
 const far=nurse(8,{flag:1,angle:-10,draws:[0]});far.run();assert.deepEqual(far.events.slice(-2),[['A',0x3ac],['A',0x65c,-70]]);
});
test('phase16 picks the nursing side and action from role, flag and heading',()=>{
 const cases=[[{flag:1,angle:5},440,-5,358],[{flag:1,angle:-5},439,-6,357],[{flag:0,draws:[0]},437,-6,357],[{flag:0,draws:[240]},438,-5,358]];
 for(const [options,id,side,b0] of cases){const f=nurse(16,options);f.run();assert.deepEqual(f.events.at(-1),['A',0x6e0,id,0,'T','P',1]);assert.equal(f.actor.execution.field4b8c,side);assert.equal(f.plan.fieldb0,b0);}
 const other=nurse(16,{role:0});other.run();assert.deepEqual(other.events.at(-1),['A',0x6e0,0,0,'T','P',1]);
});
test('phase24 uses fieldb0 for role1 and the peer goal +f0 otherwise, with +3b7c held on the target',()=>{
 const lead=nurse(24,{b0:358});lead.run();assert.deepEqual(lead.events.at(-1),['A',0x6e4,358,0x167,0,'P']);
 const mismatch=nurse(24,{role:0,peerGoal:{field44:1}});mismatch.run();assert.deepEqual(mismatch.events.at(-1),['m',0x68,'L',27]);
 const zero=nurse(24,{role:0,peerGoal:{field44:62,fieldf0:0}});zero.actor.execution.field3b7c=constructNativeSpriteReference({});zero.run();assert.deepEqual(zero.events.at(-1),['m',0x68,'L',27]);assert.equal(zero.actor.execution.field3b8c,3);
 const follow=nurse(24,{role:0,peerGoal:{field44:62,fieldf0:11}});follow.actor.execution.field3b7c=constructNativeSpriteReference({});follow.run();assert.deepEqual(follow.events.at(-1),['A',0x6e4,11,0x167,0,'P']);
});
test('peer-goal phases 21, 33, 41 and 45 branch on the peer plan ID, +78 and attempts',()=>{
 const t=(phase,options)=>{const f=nurse(phase,options);f.run();return f.events.at(-1);};
 assert.deepEqual(t(21,{peerGoal:{field44:62,field78:44}}),['m',0x68,'L',24]);
 assert.deepEqual(t(21,{peerGoal:{field44:62,field78:43},attempts:21}),['m',0x68,'L',27]);
 assert.deepEqual(t(33,{peerGoal:{field44:62,field78:20}}),['m',0x68,'L',36]);
 assert.deepEqual(t(33,{peerGoal:{field44:1}}),['m',0x68,'L',51]);
 assert.deepEqual(t(41,{peerGoal:{field44:62},attempts:21}),['m',0x68,'L',51]);
 assert.deepEqual(t(45,{peerGoal:{field44:62,field78:24}}),['m',0x68,'L',24]);
});
test('phases 22/34/46 jump back; 27 and 48 stand the peer up and fail; 28 releases and completes',()=>{
 for(const [phase,to] of[[22,20],[34,32],[46,40]]){const f=nurse(phase);f.run();assert.deepEqual(f.events,[['m',0x68,'L',to]]);}
 for(const phase of[27,48]){const f=nurse(phase);f.run();assert.deepEqual(f.events,[['P',0x84,0,5],['m',0x58]]);}
 const done=nurse(28);done.run();assert.deepEqual(done.events,[['m',0xc],['A',0x8a8,'T','E',1,0],['m',0x54]]);
});
test('tail: remainder1 reads the peer goal, 2 finishes with5, 3 fails, and a replaced plan stops',()=>{
 const one=nurse(1);one.run();assert.deepEqual(one.events,[['peer+c']]);
 const two=nurse(2);two.run();assert.deepEqual(two.events,[['m',0x50,'L']]);assert.equal(two.plan.field34,5);
 const three=nurse(3);three.run();assert.deepEqual(three.events,[['m',0x58]]);
 const replaced=nurse(12,{changeId:true});replaced.run();assert.deepEqual(replaced.events.at(-1),['A',0x6e0,434,0,'T','P',1]);
});

import {createNativePlanCarryPet} from '../../web/petz/native-plan-carry-pet.js';
// Plan10 carryPet554f80..5557ef through its owner/manager hooks.
function carry(phase,{status=1,role=0,second=0,third=0,attempts=0,count=0,draws=[],rect={field0:10,field4:10,field8:20,fieldc:20},leave=0,door=null,target=null,held=0,holder=null,peerState=0,inCase=0,changeId=false}={}){
 const events=[],empty={tag:'empty',field130:{field4:0}},manager={tag:'manager'},peer={execution:{field0:{address:0x5b92d8},field302c:peerState,flag3e0c:0},field130:{field4:0}},plan={field4:10,field8:constructNativeSpriteReference({}),field14:target,field24:peer,field28:role,field2c:second,field30:third,field34:status,field38:phase,field3c:count,field40:attempts,field58:0};
 const actor={execution:{field0:{address:0x5b88c0},field3d50:manager,field3e04:30}},pending=[...draws];
 const name=x=>x===actor?'A':x===peer?'P':x===empty?'E':x===plan?'L':x===target&&x!==null?'T':x;
 const world={global66acf8:empty,nextRandom:()=>pending.length?pending.shift():0,getShell:()=>({field2ac:0,field2b0:0,field2b4:640,field2b8:480}),selectNativeDoor4b79f0:()=>door,resolveReferenceLinkHead:()=>{const h={};h.field4=h;h.field8=h;return h;},
  invokeNativeCarryPetPlanVirtual:(a,t,slot,...args)=>{events.push([name(a),slot,...args.map(name)]);if(slot===0x328)return Object.assign(args[0],rect);if(slot===0x4e8)return leave;if(slot===0x8b4)return args[0]===1?7:args[0]===2?8:9;if(slot===0x358)return held;if(slot===0x33c)return holder??empty;if(slot===0x330)return inCase;if(slot===0x6e0&&changeId)plan.field4=99;},
  invokeNativeCarryPetPlanManagerVirtual:(m,t,slot,...args)=>{events.push(['m',slot,...args.map(name)]);if(slot===0xc)return{field14:target};}};
 return{events,plan,actor,peer,run:()=>createNativePlanCarryPet(world).execute(actor,plan)};
}
test('carryPet status0 resets +4b8a/+6c and role1 jumps to phase16',()=>{
 const f=carry(0,{status:0,role:1});f.actor.execution.flag4b8a=1;f.plan.flag6c=1;f.run();assert.deepEqual([f.plan.field34,f.actor.execution.flag4b8a,f.plan.flag6c],[1,0,0]);assert.deepEqual(f.events,[['m',0x68,'L',16]]);
});
test('carryPet phase0 approaches the peer; phase1 stays onscreen or asks +4e8 before jumping to16',()=>{
 const f=carry(0);f.run();assert.deepEqual(f.events.slice(0,2),[['A',0x740],['A',0x6b8,'P']]);assert.deepEqual([f.actor.execution.field3da4,f.actor.execution.field3d6c,f.plan.field58],[1,2,0]);
 const stay=carry(1);stay.run();assert.deepEqual(stay.events.map(e=>e[1]),[0x328,0x358,0x330]);
 const go=carry(1,{rect:{field0:700,field4:10,field8:720,fieldc:20},leave:1});go.run();assert.deepEqual(go.events.slice(-2),[['A',0x4e8],['m',0x68,'L',16]]);assert.equal(go.plan.flag6c,1);
});
test('carryPet phase5 stands up when the peer is in a carried state or an infant',()=>{
 const f=carry(5,{peerState:8});f.run();assert.deepEqual(f.events.slice(-2),[['A',0x84,0,5],['m',0x68,'L',8]]);
});
test('carryPet phase16 role1 drifts from the view centre with rand2/490a00 and keeps300 from the edges',()=>{
 const f=carry(16,{role:1,draws:[0,0,0,0,0,0]});f.run();assert.deepEqual(f.events.at(-1),['A',0x6b4,220,140]);assert.deepEqual([f.actor.execution.field3d84,f.actor.execution.field3d5c],[9,30]);
 const doorway=carry(16,{role:1,door:{execution:{field3c68:100,field3c6c:100,field3c70:300,field3c74:300}},draws:[0,0,4]});doorway.run();assert.deepEqual(doorway.events.at(-1),['A',0x6b4,250,100]);
 const wander=carry(16,{draws:[40,80]});wander.run();assert.deepEqual(wander.events.at(-1),['A',0x6b4,20,10]);
});
test('carryPet phase17 replaces a held target with Empty and returns to phase16; phase24 notifies and completes',()=>{
 const target={tag:'target',field130:{field4:0}},f=carry(17,{target,held:1});f.run();assert.deepEqual(f.events.slice(-1),[['m',0x68,'L',16]]);
 const done=carry(24,{target});done.run();assert.deepEqual(done.events,[['P',0x790,0x15,'T','E'],['m',0xc],['A',0x8a8,'T','E',1,0],['m',0x54]]);
});
test('carryPet tail fails at remainder1 when the peer is in the Case and finishes with5 at remainder2',()=>{
 const f=carry(9,{inCase:1});f.run();assert.deepEqual(f.events.slice(-1),[['m',0x58]]);
 const two=carry(2);two.run();assert.deepEqual(two.events,[['m',0x50,'L']]);assert.equal(two.plan.field34,5);
});
