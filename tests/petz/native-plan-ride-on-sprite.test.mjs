import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePlanRideOnSprite} from '../../web/petz/native-plan-ride-on-sprite.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

// Plan72 rideOnSprite565880..565a66 through its owner/manager hooks.
function fixture(phase,{status=1,lead=-1,distance=9,accepts=0,holder=null,draws=[],attempts=0,changeId=false}={}){
 const events=[],empty={tag:'empty'},manager={tag:'manager'},target={execution:{field0:{address:0x5b92d8}}};
 const actor={execution:{field0:{address:0x5b88c0},field3d50:manager,field3d8c:lead}},plan={field4:72,field14:target,field34:status,field38:phase,field58:attempts};
 const name=x=>x===actor?'A':x===target?'T':x===empty?'E':x===plan?'P':x;
 const world={global66acf8:empty,nextRandom:()=>draws.shift(),
  invokeNativeRideOnSpritePlanVirtual:(a,t,slot,...args)=>{events.push([name(a),slot,...args.map(name)]);if(slot===0x6b8&&changeId)plan.field4=99;if(slot===0x324)return distance;if(slot===0x358)return accepts;if(slot===0x33c)return holder;},
  invokeNativeRideOnSpritePlanManagerVirtual:(receiver,t,slot,...args)=>{events.push(['m',slot,...args.map(name)]);if(slot===0xc)return{field14:target};}};
 return{events,actor,plan,target,run:()=>createNativePlanRideOnSprite(world).execute(actor,plan)};
}
test('status0 publishes status1 and clears the attempt counter before phase0 sets lead mode3 and approaches',()=>{
 const f=fixture(0,{status:0,attempts:4});f.run();
 assert.deepEqual([f.plan.field34,f.plan.field58,f.actor.execution.field3d84,f.actor.execution.field3d78],[1,0,3,-1]);
 assert.deepEqual(f.events,[['A',0x740],['A',0x6b8,'T']]);
});
test('phase0 captures the plan ID before +6b8; a replaced plan skips the tail',()=>{
 const f=fixture(0,{changeId:true});f.run();assert.deepEqual(f.events.map(e=>e[1]),[0x740,0x6b8]);
});
test('phase1 jumps to4 once a lead point exists, otherwise fails within five units',()=>{
 const lead=fixture(1,{lead:83});lead.run();assert.deepEqual(lead.events,[['m',0x68,'P',4]]);
 const near=fixture(1,{distance:4});near.run();assert.deepEqual(near.events,[['A',0x324,'T'],['m',0x58]]);
 const far=fixture(1,{distance:5});far.run();assert.deepEqual(far.events,[['A',0x324,'T'],['A',0x358,'T'],['A',0x33c,'T']]);
 const held=fixture(1,{distance:5,holder:{}});held.run();assert.deepEqual(held.events.at(-1),['m',0x58]);
});
test('phase4 rides through Pet+6f4 and phase7 retries twice before a 50% failure roll',()=>{
 const ride=fixture(4);ride.run();assert.equal(ride.plan.field4c,0);assert.deepEqual(ride.events,[['A',0x6f4,'T']]);
 const first=fixture(7,{attempts:0});first.run();assert.deepEqual(first.events,[['m',0x68,'P',0]]);
 const fail=fixture(7,{attempts:1,draws:[4*49]});fail.run();assert.deepEqual(fail.events,[['m',0x58]]);
 const retry=fixture(7,{attempts:1,draws:[4*50]});retry.run();assert.deepEqual(retry.events,[['m',0x68,'P',0]]);
});
test('phase8 releases the goal target to Empty and completes; remainders2/3 finish or fail',()=>{
 const f=fixture(8);f.run();assert.deepEqual(f.events,[['m',0xc],['A',0x8a8,'T','E',1,0],['m',0x54]]);
 const two=fixture(6);two.run();assert.equal(two.plan.field34,5);assert.deepEqual(two.events,[['m',0x50,'P']]);
 const three=fixture(3);three.run();assert.deepEqual(three.events,[['m',0x58]]);
 const negative=fixture(-3);negative.run();assert.deepEqual(negative.events,[]);
});
test('Pet+6f4 4f5240 stands up, retargets +4b10 and enters state28 in source order',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),order=[],stop={nativeCode:1};
 actor.execution.field0={address:0x5b88c0};constructNativeSpriteReference(actor.execution.field4b10);const target={field130:{field4:0}},head={};head.field4=head;head.field8=head;
 const world={...heap.hostServices,resolveReferenceLinkHead:()=>{order.push('link');return head;},invokeNativeFollowPlanOwnerVirtual:(a,t,slot,...args)=>{order.push([slot,...args]);if(slot===0x84)return;throw stop;}};
 const api=createNativePlanRideOnSprite(world);
 // State28 entry itself needs the full state machine; the evidence test pins push0x1c/call4d32f0.
 assert.throws(()=>api.ownerVirtual(actor,actor.execution.field0,0x6f4,target),e=>e===stop||/Goal token target/.test(e.message));
 assert.deepEqual(order.slice(0,2),[[0x84,1,5],'link']);assert.equal(actor.execution.field4b10.fieldc,target);
});
