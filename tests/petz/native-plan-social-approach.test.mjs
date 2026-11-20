import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePlanSocialApproach} from '../../web/petz/native-plan-social-approach.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
function fixture(phase){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=heap.hostServices.allocateNativePetConstruction(8);actor.execution={field0:{address:0x5b7e28},field3d50:{field0:{}},field3e04:20};const calls=[],peer={execution:{flag3e0c:0}},p={field4:30,field34:1,field38:phase,field24:peer,field28:1,field2c:0,field30:50,field58:0},world={getNativeSocialApproachStackBytes:n=>new Uint8Array(n).fill(0xa5),invokeNativeSocialApproachVirtual:(a,t,s,...args)=>{calls.push([s,...args]);return 0;},invokeNativeSocialApproachManagerVirtual:(a,m,t,s,...args)=>calls.push(['m',s,...args])};return{heap,actor,p,world,calls,api:createNativePlanSocialApproach(world)};}
test('social approach startup and signed common phase completion preserve native order',()=>{
 const f=fixture(1);f.p.field34=0;f.p.field28=0;f.p.field30=100;f.api.execute(f.actor,f.p);assert.deepEqual(f.calls,[[0x84,0,5],['m',0x68,f.p,40]]);assert.deepEqual([f.p.field34,f.p.field58,f.p.flag6c],[1,0,1]);
 for(const phase of[-3,-2,-1,2,3,58,59]){const x=fixture(phase);x.api.execute(x.actor,x.p);assert.deepEqual(x.calls,phase%4===2?[['m',0x50,x.p]]:phase%4===3?[['m',0x58]]:[]);}
});
test('social approach phase52 preserves low-byte AND arithmetic and relation output byte',()=>{
 for(const [known,score,action] of [[0,999,1],[1,25,468],[1,26,266]]){const f=fixture(52),calls=[];f.world.invokeNativeSocialApproachVirtual=(a,t,s,...args)=>{calls.push([s,...args]);if(s===0x760){args[1].flag4=known;args[1].field0=score;}};f.api.execute(f.actor,f.p);assert.equal(calls[0][0],0x760);assert.equal(calls.some(x=>x[0]===0x3c4),!known);assert.deepEqual(calls.at(-1),[0x63c,f.p.field24,0,action,1]);assert.equal(f.p.field58,0);}
});
test('social approach phase20 keeps captured projection table and original stack argument staging',()=>{
 const f=fixture(20),table=f.actor.execution.field0,changed={},helper={execution:{field0:{}}},ref=constructNativeSpriteReference({});f.actor.execution.field3dd8=ref;f.actor.execution.field4aec=helper;f.p.field24=null;
 const peer={execution:{field0:{}},field130:{field4:0}},head={};head.field4=head;head.field8=head;f.p.field24=peer;f.world.resolveReferenceLinkHead=()=>head;
 f.world.invokeNativeSocialApproachVirtual=(a,t,s,...args)=>{if(s===0x8f4){Object.assign(args[0],{field0:11,field4:22});return;}if(s===0x374){f.actor.execution.field0=changed;return 33;}if(s===0x3e0){assert.equal(t,table);assert.deepEqual(args.slice(1),[11,22,33,0,50,0]);Object.assign(args[0],{field0:44,field4:55});return args[0];}if(s===0x38){assert.equal(a,helper);assert.deepEqual(args.slice(1),[44,55]);}if(s===0x350)return 0;};
 f.api.execute(f.actor,f.p);assert.equal(ref.fieldc,peer);assert.deepEqual([f.actor.execution.field3d68,f.actor.execution.field3d6c,f.actor.execution.field303c],[32,2,4]);
});

test('social approach phase48 reads live RECT bytes from both captured real Shell owners',()=>{
 for(const sample of[0,4]){const f=fixture(48),first=createNativeShellStorage(f.heap.hostServices.allocateNativePetConstruction(0x764)),second=createNativeShellStorage(f.heap.hostServices.allocateNativePetConstruction(0x764));Object.assign(first.field2ac,{left:0,right:100});Object.assign(second.field2ac,{left:10,right:999});let reads=0;const turns=[];
 f.p.field30=-2;f.world.getShlGlobals=()=>{reads++;if(reads===1)return first;first.field2ac.left=40;return second;};f.world.nextRandom=()=>sample;
 f.world.invokeNativeSocialApproachVirtual=(a,t,slot,...args)=>{if(slot===0x328){Object.assign(args[0],{field0:45,field8:55});return args[0];}if(slot===0x374)return 128;if(slot===0x65c)turns.push(args[0]);};
 f.api.execute(f.actor,f.p);assert.equal(reads,2);assert.deepEqual(turns,[sample===0?32:-32]);assert.equal(f.actor.execution.field303c,4);
 }
});

test('social approach captures screen-side threshold before the RNG callback mutates the point',()=>{
 const f=fixture(48);f.p.field30=-2;let rect;const turns=[];f.world.getShlGlobals=()=>({field2ac:{left:0,right:100}});f.world.nextRandom=()=>{rect.field0=-999;return 0;};
 f.world.invokeNativeSocialApproachVirtual=(a,t,slot,...args)=>{if(slot===0x328){rect=args[0];rect.field0=60;return rect;}if(slot===0x374)return 128;if(slot===0x65c)turns.push(args[0]);};
 f.api.execute(f.actor,f.p);assert.deepEqual(turns,[32]);
});
test('social approach routes its 55ae54 look-at call through Pet+6c0 4f4a30',()=>{
 const f=fixture(0),target={},gaze=[];delete f.world.invokeNativeSocialApproachVirtual;f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s,...args)=>{gaze.push([a,t,s,...args]);return 7;};
 assert.equal(f.api.ownerVirtual(f.actor,f.actor.execution.field0,0x6c0,target),7);assert.deepEqual(gaze,[[f.actor,f.actor.execution.field0,0xdc,1,target,0,2500,0]]);
});
test('social approach phase52 Pet+63c 4f3900 retargets +4b10 and stores fields before +84(0,5)',async()=>{
 const {createNativeActorStorage}=await import('../../web/petz/native-actor-storage.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),stop={nativeCode:1},world={...heap.hostServices,resolveReferenceLinkHead:a=>heads.get(a)},make=()=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);return a;},actor=make(),peer=make(),s=actor.execution,table=s.field0;constructNativeSpriteReference(s.field4b10);
 let seen;world.invokeNativeGoToPlanOwnerVirtual=(a,t,slot,...args)=>{seen=[a,t,slot,...args,s.field4b10.fieldc,s.field3c8c,s.field4b30,s.flag3c90];throw stop;};
 assert.throws(()=>createNativePlanSocialApproach(world).ownerVirtual(actor,table,0x63c,peer,7,468,0x101),e=>e===stop);
 assert.deepEqual(seen,[actor,table,0x84,0,5,peer,7,468,1]);assert.equal(heads.get(peer).field4,s.field4b10);
});
test('social approach owner dispatch reaches a recovered Pet body for every Plan30 Pet slot',async()=>{
 const {createNativeActorStorage}=await import('../../web/petz/native-actor-storage.js');
 for(const slot of[0xf8,0x26c,0x3ac,0x3c8,0x3e0,0x68c,0x8f4,0x6c0,0x63c]){const sentinel={},world={invokeUnknownNativeSSBringPropOwnerVirtual:(a,t,s)=>{throw Object.assign(sentinel,{slot:s});}},actor={execution:{field0:{address:0x5b92d8}}};
  try{createNativePlanSocialApproach(world).ownerVirtual(actor,actor.execution.field0,slot,{},{},0,0);}catch(error){assert.ok(error!==sentinel||error.slot!==slot,`slot0x${slot.toString(16)} is unrecovered`);}}
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b7e28};
 assert.equal(createNativePlanSocialApproach({...heap.hostServices}).ownerVirtual(actor,actor.execution.field0,0x3c8),undefined);
 assert.deepEqual(['0x6e8','0x630','0x858','0x7a0'].map(k=>[actor.fudgers[k].field10,actor.fudgers[k].field8]),[[30,2],[30,2],[-40,2],[-40,2]]);
});
