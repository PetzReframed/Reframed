import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePlanDig} from '../../web/petz/native-plan-dig.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

// Plan21 dig557f50..558952 through its owner/manager hooks.
function dig(phase,{status=1,role=0,draws=[],buried=null,found=null,peerValue=0,onShelf=1,changeId=false,still=1}={}){
 const events=[],empty={tag:'empty'},manager={tag:'manager'},target={tag:'target',field130:{field4:0}},heads=new Map();
 const peer={tag:'peer',execution:{field0:{address:0x5b92d8}},field130:{field4:0}};
 const actor={execution:{field0:{address:0x5b88c0},field3d50:manager}};
 const plan={field4:21,field14:target,field24:peer,field28:role,field34:status,field38:phase,field40:0};
 const name=x=>x===actor?'A':x===peer?'P':x===empty?'E':x===plan?'L':x===target?'T':x===buried?'B':x===found?'F':x;
 const pending=[...draws];
 const world={global66acf8:empty,nextRandom:()=>pending.length?pending.shift():0,resolveReferenceLinkHead:t=>{if(!heads.has(t)){const h={};h.field4=h;h.field8=h;heads.set(t,h);}return heads.get(t);},
  invokeNativeDigPlanVirtual:(a,t,slot,...args)=>{events.push([name(a),slot,...args.map(name)]);if(a===peer&&slot===0x18c)return peerValue;if(slot===0x350)return onShelf;if(slot===0x3f0)return buried;if(slot===0x380)return found;if(slot===0x36c)return still;if(slot===0x6e0&&changeId)plan.field4=99;return 0;},
  invokeNativeDigPlanManagerVirtual:(receiver,t,slot,...args)=>{events.push(['m',slot,...args.map(name)]);if(slot===0xc)return{field14:target};}};
 return{events,plan,actor,world,run:()=>createNativePlanDig(world).execute(actor,plan)};
}
test('phase0 off the shelf jumps to phase4 without moving',()=>{
 const f=dig(0,{onShelf:0});f.run();assert.deepEqual(f.events,[['A',0x350],['m',0x68,'L',4]]);
});
test('phase4 approach keeps role-0 locomotion stores and the 25% wander byte, then reaches the even tail',()=>{
 for(const [draw,flag] of[[96,1],[100,0]]){const f=dig(4,{draws:[draw]});f.run();const s=f.actor.execution;
  assert.deepEqual(f.events.slice(0,3),[['A',0x740],['A',0x3ac],['A',0x6b8,'P']]);assert.deepEqual([s.field3d84,s.flag3d71,s.field3d68,s.field3d60,s.field3d64,s.flag3d70,f.plan.field4c],[4,0,32,-96,96,flag,0]);}
});
test('phase6 rand2(-64,64) then phase%4==2 finishes with status5',()=>{
 const f=dig(6,{draws:[0]});f.run();assert.equal(f.plan.field54,-64);assert.equal(f.plan.field34,5);assert.deepEqual(f.events.at(-1),['m',0x50,'L']);
});
test('phase14 continues at the tail when the target holds 100+, otherwise jumps to 8 (10%) or 12',()=>{
 const full=dig(14,{peerValue:100});full.run();assert.deepEqual(full.events.at(-1),['m',0x50,'L']);
 const near=dig(14,{peerValue:3,draws:[0,0]});near.run();assert.equal(near.plan.field54,-64);assert.deepEqual(near.events.at(-1),['m',0x68,'L',8]);
 const far=dig(14,{peerValue:3,draws:[40]});far.run();assert.deepEqual(far.events.at(-1),['m',0x68,'L',12]);
});
test('phase16 picks up the +380 candidate selection result or jumps to 28 when none exists',()=>{
 const missing=dig(16);missing.run();assert.deepEqual(missing.events,[['A',0x380,'A',0,'P',-1],['m',0x68,'L',0x1c]]);
 const found={tag:'found',field130:{field4:0}},hit=dig(16,{found});constructNativeSpriteReference(hit.plan.field8={});hit.plan.field8.fieldc=null;
 Object.defineProperty(hit.plan,'field14',{get(){return hit.plan.field8.fieldc;},configurable:true});hit.run();
 assert.deepEqual(hit.events.slice(0,2),[['A',0x380,'A',0,'P',-1],['A',0x6d0,'F',0x115,'P',0]]);
 const carrying=dig(16,{role:1});carrying.run();assert.deepEqual(carrying.events[0],['A',0x678,0x114,'P']);
});
test('status0 takes Pet+3f0 buried target into the second reference before dispatching',()=>{
 const buried={tag:'buried',field130:{field4:0}},f=dig(6,{status:0,buried,draws:[0]});constructNativeSpriteReference(f.plan.field18={});f.plan.field18.fieldc=null;
 Object.defineProperty(f.plan,'field24',{get(){return f.plan.field18.fieldc;},configurable:true});f.run();
 assert.equal(f.plan.field34,5);assert.equal(f.plan.field24,buried);assert.deepEqual(f.events[0],['A',0x3f0]);
});
test('phase%4==1 below16 fails when a role target is no longer +36c reachable; replaced plans skip the tail',()=>{
 const f=dig(5,{role:2,still:0});f.run();assert.deepEqual(f.events,[['A',0x36c,'T'],['m',0x58]]);
 const g=dig(12,{changeId:true});g.run();assert.deepEqual(g.events,[['A',0x6e0,0x112,0,'T','P',1]]);
});
test('phase36 releases the goal target to Empty and completes',()=>{
 const f=dig(36);f.run();assert.deepEqual(f.events,[['m',0xc],['A',0x8a8,'T','E',1,0],['m',0x54]]);
});
